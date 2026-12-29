# son_tra_trail_quest

Flutter mobile client for SonTra ReLoop.

Guide guest counts include paid bookings only. Pending checkout holds affect
available seats for up to 15 minutes but are not counted as paid guests.
Run `python manage.py expire_booking_holds --watch` alongside the backend for
automatic release every 30 seconds, or schedule `python manage.py expire_booking_holds`
once per minute. Docker Compose includes the `booking-expiry` worker.
Guide list refreshes and new bookings also release overdue holds. These changes
do not modify the database until the updated backend/worker is running.

Run against the Android emulator host backend:

```sh
flutter run
```

For a physical device, staging or production, pass the backend HTTPS origin without `/api/v1`.
Local HTTP is available only in debug builds on `10.0.2.2`, `localhost` or `127.0.0.1`.

```sh
flutter run --dart-define=API_BASE_URL=https://api.example.com
```

### iOS

The iOS target uses bundle ID `com.sontra.reloop`. On macOS with Xcode and
CocoaPods, run these commands from `mobile` to build the Railway release:

```sh
flutter pub get
flutter build ipa --release --dart-define=API_BASE_URL=https://sontrareloop-production.up.railway.app
```

Select the Apple development team for **Runner** in `ios/Runner.xcworkspace`
before exporting. Use TestFlight or a signed export for registered iPhones.
To compile for the simulator, use `flutter build ios --simulator` with the same
`API_BASE_URL` definition. [Flutter iOS release guide](https://docs.flutter.dev/deployment/ios)

For Google sign-in, register an OAuth client of type **iOS** for
`com.sontra.reloop`. Set `GIDClientID` and the reversed client ID URL scheme
in `ios/Runner/Info.plist`, and set `GIDServerClientID` to the Web OAuth
client ID accepted by the Railway backend. Facebook sign-in currently
supports Android and web. [Google iOS setup](https://developers.google.com/identity/sign-in/ios/start-integrating/)

### Authentication and deployment

- Facebook uses App ID `1741111640521083`. Set `FACEBOOK_CLIENT_TOKEN` for that app in `android/local.properties` or in the Android build environment. In Meta, register Android package `com.sontra.reloop`, activity `com.sontra.reloop.MainActivity`, and the key hashes for the builds you distribute. If the app is in development mode, sign in with an account assigned to the Meta app.
- Set `FACEBOOK_APP_ID=1741111640521083` and `FACEBOOK_APP_SECRET` in `backend/.env` or the server environment. Use the App Secret from **App settings → Basic** for the backend and the Client Token from **App settings → Advanced** for Android. Restart the backend after changing these settings. For Vite, set `VITE_FACEBOOK_APP_ID=1741111640521083` and register the web app's HTTPS domain in Meta. [Meta Android setup](https://developers.facebook.com/docs/facebook-login/android/)
- For Google on Android, set `GOOGLE_CLIENT_ID` in `android/local.properties` or the build environment to the Web OAuth client ID accepted by the backend. An explicit `--dart-define=GOOGLE_CLIENT_ID=<web-client-id>` takes precedence. In the same Google Cloud project, register an Android OAuth client for `com.sontra.reloop` with the SHA-1 of the APK's signing certificate. Use `gradlew.bat :app:signingReport` from `android` on Windows to find the debug SHA-1. [Google Android setup](https://developers.google.com/identity/sign-in/android/legacy-gsi-start)
- For native TLS pinning, pass `--dart-define=API_TRUSTED_CERTIFICATES=<base64-pem-bundle>` with the API deployment's current and backup trust anchors. The shared API client uses only these anchors when configured. Test both certificates before a rollout so the app can connect during rotation. Flutter Web uses the browser's TLS validation.
- For VNPay, set `--dart-define=VNPAY_RETURN_ORIGIN=https://your-web-domain` to match the backend's `VNPAY_FRONTEND_URL` when hosted separately. The default debug return origin is `http://localhost:5173`.
- The checkpoint picker debounces lookups and keeps the latest 200 results in memory. Production deployments can set `--dart-define=MAP_GEOCODING_URL=https://your-geocoder/reverse`. The public Nominatim instance has an application-wide usage limit. [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/)

Tap the avatar in the customer or guide profile to select an image from the gallery.
The app uploads it using authenticated multipart `PATCH /api/v1/accounts/me/`
with the `avatar` field. The backend accepts JPG, PNG, and WebP up to 5 MB,
normalizes the image, and returns the saved `user.avatar_url`.
The backend media URL must be reachable by the device; production hosting must
serve `MEDIA_ROOT` at `MEDIA_URL`.

Route previews use the backend `GET /api/v1/tours/walking-route/` endpoint.
It requests full walking geometry between ordered checkpoints, caches it for
24 hours, and never substitutes a straight checkpoint line when routing fails.
Set backend `WALKING_ROUTER_URL` to an OSRM endpoint imported with a pedestrian
profile. The default is FOSSGIS's `routed-foot` service; the profile name in the
URL alone does not change the routing mode. See the
[service usage policy](https://routing.openstreetmap.de/about.html).
Checkpoint coordinates are sent to that configured service. For production,
use a suitable hosted/self-hosted walking router and a shared Django cache.
