# Bug list (W3)

| # | Bug | Found | Owner | Status |
| --- | --- | --- | --- | --- |
| 1 | The map always opened on New Delhi, and so did the pin picker for a draft without a place. A walker elsewhere never saw their own reports | 27 Dec, on a phone with APK 1.0 | P1 | Fixed: both open near a walker who allowed location, and have a "Center on me" button. Without location, the map opens at the newest report. In APK 1.1; not yet tried on a phone |
| 2 | The map's corner showed a Ukrainian flag, from Leaflet's default label | same | P1 | Fixed: Leaflet and OpenStreetMap are credited in text only |
| 3 | The complaint letter gave the place only as coordinates | 27 Dec, by the owner | P1 | Fixed: the letter ends with a Google Maps link to the same rounded place, in all 11 languages |
| 4 | The street drawing and boxed screens looked childish | 27 Dec, by the owner | P1 | Fixed (U6): new lane, type and layout, with Dusk as the default look. Smoothness not yet tried on a phone |
| 5 | People could not ask to join the closed test on Google Play | 28 Dec, by the owner | P1 | Added: a sign-up form on the download page, in all 11 languages. Emails are read with `ops/testers.sh` and deleted after 90 days |
| 6 | Testers waited for the team to add each email by hand, because Google Play has no API for email lists | 29 Dec, by the owner | P1 | Changed: the download page now gives three steps (join the Google Group, become a tester, install), in all 11 languages. The sign-up endpoint stays for older APKs |
