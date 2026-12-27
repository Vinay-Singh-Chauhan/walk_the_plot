# Secrets and privacy check (W5), 27 Dec 2026

Checked on `main` at `bfde635`, the live site at `b5ced2e` and the APK built from `15022c2`.

| Check | Result |
| --- | --- |
| gitleaks, full git history (132 commits) | No leaks |
| Our real Sarvam key, searched for in git history, tracked files, the live site's page, scripts and styles, and the APK | Not found |
| Personal email addresses, phone numbers and home folders in tracked files | None. The one phone number is a made-up test value |
| Recordings stored on the server or phone | None. The offline store rejects audio |
| Transcripts erased after 7 days, unfinished walks and unconfirmed drafts deleted after 24 hours | Hourly jobs in the code, covered by tests |
| Public map | Rounded to 4 decimals (about 11 m), no names |
| Log lines | No audio, transcript, location or key. **Fixed:** a rejected database row could have appeared in an error's detail; `logServerErrorDetail: false` now leaves it out |
| README privacy note | Added what stays on the device, that the poster can quote the walker, and the web server's logs |

**Known:** the author's email address is in the commit history, as with any public Git repository.

**Still open, needs a person:** the live site on a real Android phone, an iPhone and a laptop; the APK on a clean phone; the "No retention" setting in the Sarvam workspace.
