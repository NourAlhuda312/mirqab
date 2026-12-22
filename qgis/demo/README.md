# فحص طبقات مرقاب في QGIS

1. افتح مشروعًا فارغًا واسحب ملفات GeoJSON الستة. الإحداثيات الأصلية WGS 84 (EPSG:4326). للقياس اعرض المشروع بالمتر EPSG:32636.
2. تحتوي Ways على 960 خطًا، وCampus على مضلّعين. ضع AOI أسفل القائمة بشفافية، وفوقه Campus ثم Ways ثم priority باللون الكهرماني وdistance بالسماوي وأخيرًا Reports مع تسميات label. كل بلاغ تجريبي.
3. استخدم Select by Location لاختيار نقاط Reports التي تقع داخل AOI. المتوقع 8 من 8. جرى التحقق حسابيًا في PostGIS بواسطة ST_Covers. نطاق الدراسة غلاف محدب لنطاقين عازلين بمقدار 150 م حول حرمي النجاح.
4. بدّل ظهور المسارين. في Statistics اختر cost_m واجمع كل السجلات لكل طبقة على حدة. المتوقع 2643.036 و1675.910 متر. الحواف المتكررة تُحسب بقدر مرات المرور. نقطة البداية A والمشي بدون رجعة.
5. حدّد leg = 1 لتشاهد A إلى B أو A إلى C. راجع ترتيب النقاط من مسار الخريطة. اعرض النتائج للفحص المستقل. لم يُجرَ مسح ميداني، ولا يثبت التطابق أن الطريق سالك اليوم.

© OpenStreetMap contributors · https://www.openstreetmap.org/copyright · ODbL
OSM-derived ways, reference AOI, campus geometry, route edges and node locations. The report descriptions and assessments are synthetic. These files are a fixed snapshot, independent of subsequent changes in the app.
