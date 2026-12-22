# Mirqab · running a fresh download

## للمناقشة على Windows 10/11 x64

1. من مستودع المشروع اختر **Code → Download ZIP**. فك الضغط كاملًا في مسار قصير قابل للكتابة، مثل `D:\MirqabDemo`. لا تشغّل من داخل الملف المضغوط.
2. افتح **Start-Mirqab.cmd**. أول مرة يحتاج إنترنت ومساحة فارغة بحدود 3 غيغابايت أو أكثر. نزّل الأدوات من مصادرها الرسمية فقط. لا تحتاج تثبيت Python أو Docker أو PostgreSQL أو إعداد ملف مفاتيح.
3. اترك النافذة مفتوحة. إذا كان 5197 مشغولًا، استخدم [المنفذ البديل 5207](http://127.0.0.1:5207/) حسب العنوان المطبوع. عند الجاهزية افتح [مرقاب](http://127.0.0.1:5197/) إذا لم يفتح تلقائيًا. الخريطة تفتح للمواطن. معلومات الفحص على [readyz](http://127.0.0.1:5197/readyz).
4. لتجربة البلدية، شغّل **Copy-Reviewer-Key.cmd**. يضع مفتاح هذه النسخة في الحافظة. من أعلى الموقع اختر **مسؤول البلدية** والصقه في خانة المفتاح. لا تعرض المفتاح في مشاركة الشاشة. استخدم تبويبًا ثانيًا للاحتفاظ بواجهة المواطن.
5. من خطط الصيانة اختر محطات العرض الثلاث، البداية A، المشي، بدون رجعة. احسب الهدفين. حسب الأولوية A ثم B ثم C لمسافة 2,643 مترًا. الأقصر A ثم C ثم B لمسافة 1,676 مترًا. البيانات تمثيلية.
6. في تجربة التبليغ فعّل خيار البلاغ التجريبي. الوصف وحده لا يظهر على الخريطة قبل التحقق من الموقع. التنبيهات تتحدث كل 20 ثانية. المراجعة تحفظ قرارًا نهائيًا. لا ترسل بيانات شخصية.
7. أوقف العرض بـ Ctrl+C من نافذة التشغيل. إعادة تشغيل الملف نفسه تحتفظ بالبلاغات. مجلد `.mirqab` خاص بنسختك، فيه قاعدة البيانات والمفاتيح. لا تضغط المجلد بعد تشغيله لإرساله للآخرين. شارك نسخة Git النظيفة فقط.

## Windows details

The first run downloads Windows x64 tools into the checkout and checks their archive hashes against `demo/downloads.json`. Python packages come from PyPI and the UI uses npm ci with the committed lockfile. The launcher stores the database in `.mirqab/db`, uses a private loopback port and runs the API with a non-owner role. Keep the folder in place. Use a fresh download for a separate demo. Do not copy private runtime folders between machines. The demo uses local tools and full-text evidence retrieval. It needs no Groq key. The OpenStreetMap tile layer needs internet. The packaged road overlay provides a basic fallback when tiles cannot load.

Windows tries port 5207 if the default port is occupied. To override this, run from PowerShell in the extracted folder:

```powershell
$env:MIRQAB_PORT="5297"
.\Start-Mirqab.cmd
```

To check a running Windows instance, use the same port setting in another PowerShell:

```powershell
.\.mirqab\python\python.exe -B -m demo.check
```

If the first download stops, reconnect and rerun the launcher. Check `.mirqab/postgres.log` for local database errors. Use the Compose route if your device restricts local executables. Do not disable system security settings.

## تشغيل التطوير من VS Code على Windows

افتح جذر المستودع الذي يحتوي Start-Mirqab.cmd ومجلدي backend وfrontend. في Terminal الأول شغّل:

```powershell
$env:MIRQAB_PORT = "5297"
.\Start-Mirqab.cmd
```

افتح http://127.0.0.1:5297/readyz وانتظر HTTP 200 وdatabase_connected بقيمة true. شغّل الفحص من جذر المشروع في Terminal جديد والخادم شغّال:

```powershell
$env:MIRQAB_PORT = "5297"
.\.mirqab\python\python.exe -B -m demo.check
```

واجهة العرض الجاهزة على http://127.0.0.1:5297/. للتعديل على React مع التحديث الفوري، افتح Terminal منفصل من الجذر وشغّل:

```powershell
$env:Path = "$((Get-Location).Path)\.mirqab\node;$env:Path"
Set-Location frontend
npm.cmd ci
$env:VITE_API_BASE_URL = "same-origin"
$env:MIRQAB_DEV_API_URL = "http://127.0.0.1:5297"
npm.cmd run dev -- --port 5173 --strictPort
```

افتح http://127.0.0.1:5173/. يصل Vite بنفسه إلى الخادم المحلي على 5297. يتطلب فحص النسخة المجمّعة إيقاف تشغيل الخادم بواسطة Ctrl+C وتشغيل Start-Mirqab.cmd مرة أخرى بعد تعديل ملفاتها. تعديلات Python تتطلب إعادة تشغيل الخادم. لتشغيل فحوصات الواجهة من مجلد frontend استخدم `npm.cmd run check`.

## Docker Compose alternative

Use a current Docker installation with Linux containers and Compose v2. From the extracted folder:

```sh
docker compose up --build -d
docker compose ps
docker compose exec -T app python -m demo.check
```

Wait for the app to become healthy. The setup service exits successfully after importing the packaged data. The UI and API share http://127.0.0.1:5197/ . In a private terminal only, run `docker compose exec -T app cat /keys/reviewer.txt` for the demo review key. Stop with `docker compose down`. Named volumes persist by default. Docker and Windows use separate databases. The advanced configuration for an externally provisioned backend is in `compose.advanced.yml`.

For the prepared GIS layers see [QGIS demo](../qgis/demo/README.md).

## What the demo contains

- 962 selected OSM ways including the two campus polygons. The study area is derived from the campus geometries and is not a municipal boundary.
- 130 historical road assessments and 16 observations with unconfirmed source coordinates. No historical observation is promoted to current evidence.
- 18 explicitly simulated observations. The simulation dataset count of 36 includes 18 assets and 18 observations.
- Eight marked examples including two pending and six approved for testing (three tour stops) on the OSM walking network. No personal submissions, backend tokens, live database dumps or private model files.
- The original source descriptions and OSM terms are in [the data notes](../data/demo/README.md).

Use only for local demonstration. The review identity is a shared demo role. This package is not intended for public deployment or production access control.
