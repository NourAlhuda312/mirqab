"""Read-only answers bound to server-resolved map reports, never client supplied facts."""
import time
import asyncio
from shared.domain import DomainError, citation, collection, feature, source_fields
from gis.services import rank

WEIGHTS = {'condition': .5, 'exposure': .25, 'accessibility': .25}
CATEGORIES = {'Pothole': 'حفرة', 'Cracking': 'تشققات', 'Uneven paving': 'رصف غير مستوٍ',
              'Obstruction': 'عائق', 'Surface wear': 'تآكل السطح', 'Other': 'مشكلة أخرى'}


def respond(c, a, dataset):
    start=time.monotonic()
    rows=resolve(c,a,dataset)
    from ai_engine.narrative import explain,intent
    base_args=dict(a)
    if intent(a)[1]:base_args['question']=a['question']+' priority'
    result=answer(rows,base_args)
    result[1]['tool_trace'][0]['duration_ms']=int((time.monotonic()-start)*1000)
    return asyncio.run(explain(rows,a,result))


def resolve(c, a, dataset):
    scope = a.get('map_context', {})
    if a['include_historical'] or dataset != 'simulation':
        raise DomainError('INVALID_ARGUMENT', 'Map report context cannot use historical evidence')
    box = scope.get('bounds')
    if box and not (-180 <= box[0] < box[2] <= 180 and -90 <= box[1] < box[3] <= 90):
        raise DomainError('INVALID_ARGUMENT', 'Invalid map bounds')
    rows = c.execute(f"""select o.observation_id id,o.asset_id,o.category_raw category,
      x.name_raw street,o.latitude,o.longitude,o.verification_status evidence_class,
      r.condition::float8,r.exposure::float8,r.accessibility::float8,r.evidence_id,
      {source_fields},o.source_locator locator,null::text description
      from geofix.observation o join geofix.asset x using(dataset_id,asset_id)
      join geofix.study_area b on b.dataset_id=o.dataset_id
      join geofix.source_document s on s.source_id=o.source_id
      left join geofix.screening r on r.dataset_id=o.dataset_id and r.asset_id=o.asset_id
        and r.cohort='synthetic_test_only'
      where o.dataset_id=%s and b.aoi_id=%s and ST_Covers(b.geom,o.geom)
      and o.verification_status='synthetic_test_only' order by o.observation_id limit 1001""",
      (dataset, a['aoi_id'])).fetchall() if scope.get('include_simulation', True) else []
    if scope.get('include_pending', True) or scope.get('include_reviewed',True):
        rows += c.execute(f"""select p.observation_id id,
          case when r.decision='approved' then p.observation_id else null end asset_id,
          p.payload->>'category_raw' category,p.payload->>'road_name_raw' street,
          coalesce(r.latitude,(p.payload->>'latitude')::float8) latitude,
          coalesce(r.longitude,(p.payload->>'longitude')::float8) longitude,
          case when r.decision='approved' and p.payload->>'verification_status'='synthetic_test_only' then 'synthetic_test_only'
            when r.decision='approved' then 'reviewed_report_not_field_verified' else 'unreviewed_field_observation' end evidence_class,
          r.condition,r.exposure,r.accessibility,
          case when r.decision='approved' then p.observation_id else null end evidence_id,
          r.reviewer_name,r.decided_at::text reviewed_at,r.reason review_reason,r.evidence_summary,
          {source_fields},p.observation_id locator,p.payload#>>'{{raw_payload,description}}' description
          from geofix.pending_observation p left join geofix.report_review r using(observation_id)
          join geofix.source_document s on s.source_id=p.source_id
          join geofix.study_area b on b.dataset_id=%s and b.aoi_id=%s
          where p.dataset_id='field-notes' and ((r.decision is null and %s) or (r.decision='approved' and %s))
          and ST_Covers(b.geom,ST_SetSRID(ST_MakePoint(coalesce(r.longitude,(p.payload->>'longitude')::float8),
              coalesce(r.latitude,(p.payload->>'latitude')::float8)),4326)) order by p.observation_id limit 1001""",
          (dataset, a['aoi_id'],scope.get('include_pending',True),scope.get('include_reviewed',True))).fetchall()
    if len(rows) > 1000:
        raise DomainError('INVALID_ARGUMENT', 'Narrow the project data before analysis')
    def matches(r):
        return (not scope.get('street') or (r['street'] or '') == scope['street']) and (
            not scope.get('category') or (r['category'] or 'Other') == scope['category']) and (
            not box or box[0] <= r['longitude'] <= box[2] and box[1] <= r['latitude'] <= box[3])
    rows = [r for r in rows if matches(r)]
    selected = scope.get('report_id')
    if selected and not any(r['id'] == selected for r in rows):
        raise DomainError('INVALID_ARGUMENT', 'Selected report is not in the active map scope')
    return rows


def answer(rows, a):
    ar = a['language'] == 'ar'
    scope = a.get('map_context', {})
    selected = next((r for r in rows if r['id'] == scope.get('report_id')), None)
    question = a['question'].lower()
    priority = any(w in question for w in ('priorit', 'أولو', 'اولو', 'رتب', 'رتّب', 'ليش', 'why'))
    text = []
    pending = [r for r in rows if r['evidence_class'] == 'unreviewed_field_observation']
    reviewed=[r for r in rows if r['evidence_class']=='reviewed_report_not_field_verified']
    cohort=selected['evidence_class'] if selected else ('reviewed_report_not_field_verified' if reviewed else 'synthetic_test_only')
    eligible = [r for r in rows if r['evidence_class'] == cohort and r.get('evidence_id')]
    ranked, excluded = rank(eligible, WEIGHTS)
    by_asset = {r['asset_id']: r for r in eligible}
    if selected:
        category = CATEGORIES.get(selected['category'], selected['category']) if ar else selected['category']
        place = selected['street'] or ('شارع غير مسمّى' if ar else 'Unnamed street')
        text.append(f"{category} — {place}.")
        if selected in pending:
            text.append('هذا البلاغ قيد المراجعة، ولم يُعتمد بعد. لا توجد له أولوية إصلاح محسوبة؛ يلزم التحقق من الموقع والحالة وعوامل التقييم أولًا.' if ar else
                        'This report is pending review and has not been approved. No repair priority has been calculated: location, condition and assessment factors need checking first.')
        elif selected['evidence_class']=='reviewed_report_not_field_verified':
            text.append((f"هذا البلاغ معتمد إداريًا بواسطة {selected.get('reviewer_name') or '—'} بتاريخ {selected.get('reviewed_at') or '—'}. الاعتماد لا يثبت وحده إجراء مسح ميداني حديث." if ar else
                         f"This report was administratively approved by {selected.get('reviewer_name') or '—'} at {selected.get('reviewed_at') or '—'}. Approval alone does not establish a current field survey."))
        else:
            text.append('هذه ملاحظة محاكاة، وليست بلاغًا ميدانيًا معتمدًا.' if ar else 'This is a simulated observation, not an approved field report.')
        if selected.get('description'):
            text.append(('الوصف المرسل: ' if ar else 'Submitted description: ') + selected['description'])
    if any(w in question for w in ('approval', 'checking', 'اعتماد', 'نفحص')):
        text.append('قبل الاعتماد: يفحص مسؤول المراجعة الموقع ونوع المشكلة، يقارن الصور أو أدلة المعاينة، يكشف البلاغات المكررة، ويسجل عوامل الحالة والاستخدام والوصول واسم المراجع وتاريخ القرار. تتوفر هذه الخطوات في شاشة مراجعة البلاغات للمراجع المخوّل.' if ar else
                    'Before approval: a reviewer checks location and problem type, inspects photos or inspection evidence, checks duplicates, and records condition, exposure and access factors plus reviewer and decision date. These checks are available in Report review to an authorized reviewer.')
    text.append((f"ضمن فلاتر الخريطة الحالية: {len(rows)} ملاحظة؛ {len(pending)} قيد المراجعة و{len(reviewed)} معتمدة إداريًا و{len(rows)-len(pending)-len(reviewed)} تمثيلية." if ar else
                 f"Within the active map filters: {len(rows)} observations; {len(pending)} pending review and {len(reviewed)} approved and {len(rows)-len(pending)-len(reviewed)} simulated."))
    if priority and reviewed:
        text.append('أولويات البلاغات المعتمدة تُقارن مع بعضها؛ المحاكاة تبقى مجموعة منفصلة.' if ar else 'Approved reports are compared within their own cohort; simulations remain separate.')
    item = None
    used = [selected] if selected else rows[:10]
    if priority and not (selected and selected in pending):
        item = next((i for i in ranked if selected and i['asset_id'] == selected['asset_id']), None) if selected else next(iter(ranked), None)
        if item:
            record = by_asset[item['asset_id']]
            parts = item['components']
            place = record['street'] or ('شارع غير مسمّى' if ar else 'Unnamed street')
            text.append((f"ترتيب {'البلاغ المحدد' if selected else 'الملاحظة الأولى'}: {item['rank']} من {len(ranked)} ملاحظات قابلة للتقييم في النطاق؛ الدرجة {item['score']*100:.1f}/100، في {place}." if ar else
                         f"{'Selected observation' if selected else 'First observation'}: rank {item['rank']} of {len(ranked)} eligible observations in scope; score {item['score']*100:.1f}/100, at {place}."))
            labels = {'condition': 'حاجة الحالة للصيانة', 'exposure': 'التعرّض للاستخدام', 'accessibility': 'أثر الوصول'} if ar else {'condition': 'Condition need', 'exposure': 'Exposure', 'accessibility': 'Access impact'}
            text.append(('حساب الدرجة (القيم من 0 إلى 1):' if ar else 'Score calculation (factors range from 0 to 1):'))
            for key, weight in WEIGHTS.items():
                text.append(f"• {labels[key]}: {record[key]:.2f} × {weight*100:.0f}% = {parts[key]*100:.1f}/100")
            dominant = max(parts, key=parts.get)
            text.append((f"أكبر مساهمة في الدرجة كانت من {labels[dominant]}. الترتيب مبني على مجموع العوامل، وليس نوع المشكلة وحده." if ar else
                         f"The largest contribution came from {labels[dominant].lower()}. Ranking uses all weighted factors, not problem type alone."))
            if len(ranked) > 1 and item['rank'] == 1:
                gap = (item['score']-ranked[1]['score'])*100
                text.append((f"يتقدم على التالي بـ{gap:.1f} نقطة؛ التعادل يُحسم بالمعرّف." if ar else f"It leads the next observation by {gap:.1f} points; ties use the identifier."))
            elif item['rank'] > 1:
                gap=(ranked[0]['score']-item['score'])*100
                text.append((f"درجته أقل من الأول في هذا النطاق بـ{gap:.1f} نقطة." if ar else f"It is {gap:.1f} points below the first observation in this scope."))
            if cohort=='synthetic_test_only':
                text.append('هذه أولوية تمثيلية للمقارنة فقط، وليست قرار إصلاح بلدي؛ عوامل الحالة والاستخدام والوصول مولّدة للمحاكاة.' if ar else 'This is a simulation ranking for comparison, not a municipal repair decision; condition, exposure and access factors are generated.')
            else:
                text.append('الدرجة مبنية على عوامل سجّلها المراجع، ولا تعني تنفيذ الإصلاح أو تحققًا ميدانيًا مستقلًا.' if ar else 'This score uses reviewer-entered factors; it does not mean a repair was performed or an independent field verification occurred.')
            used = [record] + ([by_asset[ranked[1]['asset_id']]] if len(ranked)>1 and item['rank']==1 else [])
        else:
            text.append('لا توجد ملاحظات بعوامل مكتملة لحساب الأولوية ضمن هذا النطاق.' if ar else 'No observations in this scope have complete factors for priority scoring.')
    elif not selected:
        text.append('حدّد بلاغًا لعرض حالته، أو اسأل عن الأولوية ضمن هذه الفلاتر. الأسئلة الحرة مدعومة للحالة والعدد والأولوية؛ لا أستنتج تفاصيل غير موجودة في السجلات.' if ar else 'Select a report for its status, or ask about priority within these filters. Free-text questions support status, counts and priority; I cannot infer missing record details.')
    warnings = ['إجابة محسوبة من سجلات الخريطة؛ دون توليد لغوي حر لهذه الإجابة.' if ar else 'Calculated from map records; no free-form generation for this answer.']
    if excluded:
        warnings.append('استُبعدت سجلات تنقصها عوامل التقييم.' if ar else 'Records with missing assessment factors were excluded.')
    if not selected and len(rows)>10 and not priority:
        warnings.append('المصادر المرفقة عيّنة لأول 10 سجلات؛ العدد يشمل كامل النطاق.' if ar else 'Attached sources cover the first 10 records; the count covers the full scope.')
    return ('completed' if rows else 'insufficient_evidence', {
        'answer': '\n'.join(text),
        'features': collection(feature(r['id'], {'type':'Point','coordinates':[r['longitude'],r['latitude']]},
                                       category=r['category'],state=r['evidence_class'],
                                       **({'priority_rank':item['rank'],'priority_score':round(100*item['score'],1)}
                                          if item and r['id']==record['id'] else {})) for r in used),
        'unlocated_record_ids': [],
        'tool_trace': [{'tool':'map_report_context','status':'completed' if rows else 'insufficient_evidence','duration_ms':0}],
    }, [citation(r) for r in used], warnings)
