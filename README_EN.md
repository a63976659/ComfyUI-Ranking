# ComfyUI-Ranking

[中文](README.md) | English

> ComfyUI Community Picks — make creation worthwhile, make sharing rewarding

A content community plugin deeply integrated into ComfyUI. It supports publishing tools, sharing workflows, recommending resources and posting tasks, building a value loop for the ComfyUI ecosystem.

---

## 🎯 Project Vision

1. **Turn creations into income** — tools and workflows can be priced and sold directly, so creators keep earning
2. **Make good content visible** — multi-dimensional rankings make quality content easier to find and use
3. **Reward sharing** — a healthy tipping system lets free sharing get support too
4. **Grow the ecosystem** — a positive loop keeps the community moving forward

---

## ✨ Core Features

### 📊 Eight rankings

| Ranking | Description | Animation |
|------|------|----------|
| **Plugins** | Publish ComfyUI node plugins; supports binding a private GitHub repository for protection | 🌊 Waterfall load |
| **Skills** | Publish AI Skill packages; choose a target folder to install | 🌊 Waterfall load |
| **Workflows** | Share workflow JSON; download and import into the workspace in one click | 🌊 Waterfall load |
| **Recommendations** | Image-and-text posts in the style of Xiaohongshu, with cover image + detail images | 🌊 Waterfall load |
| **Discussion** | Community talk with rich-text posts, comment trees and post tips | 🕳️ Abyss gather |
| **Prompts** | Image/video prompt market with custom tags; paid prompts unlock for one-click copy | 🧱 Tetris stack drop |
| **Tasks** | Post outsourcing requests with deposit escrow, final payment settlement and dispute appeals | ⚡ Data stream slide |
| **Creators** | Top creators ranked by contribution, followers and total tips received | 🌀 Fan unfold |

### 🌐 Internationalization

- **Bilingual UI** — full Chinese/English switching
- **Transaction type localization** — transaction records display in multiple languages

### 🚀 Minimal effort

- **One-click install** — downloads to a staging folder and publishes into `custom_nodes` only after success; no manual `git clone`
- **One-click load** — downloaded workflows go straight into the workspace; purchased content stays available forever
- **Auto update** — periodically checks GitHub versions and applies a one-click overwrite update
- **Performance** — SWR caching, offline fallback, N+1 query protection

### 💬 Social

- **Likes and favorites** — mark content you like for later
- **Follow and followers** — follow creators and browse follower/following lists
- **Comments** — nested comment trees that stay stable
- **Direct messages** — instant chat with real-time delivery
- **Notification center** — likes, replies, purchases and other alerts in one place
- **Prompt market** — publish and trade image/video prompts; unlock and copy in one click

### 💰 Value system

- **Free pricing** — set any credit price (1 credit = 1 yuan) or make it free
- **Easy top-up** — scan an Alipay QR code and pay in seconds
- **Unified balance model** — balance is the spendable amount; earn_balance/tip_balance are cumulative stats
- **Safe withdrawal** — tiered fees, withdraw to Alipay
- **Transaction history** — full records of purchases, tips, top-ups and withdrawals

### 🔒 Security

- **Content protection** — paid content is recorded in the cloud forever; one purchase lasts a lifetime
- **Private repo protection** — bind a private GitHub repository with a key
- **Account safety** — email-based verification and risk control
- **Image moderation** — multi-cloud smart moderation filters inappropriate content
- **Admin permissions** — a complete admin permission system for disputes and reviews

---

## 🔌 Open API (for third-party plugins)

The project offers a general Open API that lets third-party ComfyUI plugins plug into RanKing's account and billing system for unified login, shared balance, charging and refunds.

### API endpoints

| Endpoint | Method | Description |
|------|------|------|
| `/api/open/verify-token` | POST | Verify a user token and return account info (nickname, avatar) |
| `/api/open/balance` | GET | Query wallet balance (balance / earn_balance / tip_balance / task_balance / frozen_balance) |
| `/api/open/deduct` | POST | Generic deduction (from available balance, written to transaction history) |
| `/api/open/refund` | POST | Refund (partial or full, back to the user's wallet) |

### Integration

- Each third-party plugin registers with RanKing for a unique `plugin_key`
- Every request must carry the `X-Plugin-Key` header
- The balance endpoint also requires `Authorization: Bearer <user_token>`
- Deduct / refund / token verify send the token in the request body's `token` field
- Each `plugin_key` has its own rate limit (default 100 requests per minute, shared across workers via a SQL minute window)

### Connected plugins

| Plugin | ID | Description |
|------|------|------|
| **NodeCraft AI** | `nodecraft_ai` | ComfyUI node dream factory — AI coding assistant |

### Security

- **Plugin Key verification**: unregistered or invalid keys get 403 immediately
- **Fine-grained permissions**: each plugin can be configured for the endpoints it may call (verify / balance / deduct / refund)
- **Independent rate limits**: isolated per `plugin_id`, no cross-effect
- **Pessimistic lock**: deduct/refund lock the wallet row with `SELECT ... FOR UPDATE` for concurrency safety
- **Hash-chain audit**: every `OPEN_DEDUCT` / `OPEN_REFUND` writes to the `Transaction` table with `prev_hash` + `tx_hash` for full traceability
- **Cross-plugin isolation**: refunds check `related_account == plugin_id`, blocking refunds across plugins
- **Refund cap**: cumulative refunded + this refund ≤ original deduction

### Error codes

| Status | Meaning |
|--------|------|
| 401 | Missing `X-Plugin-Key` or user token |
| 402 | Insufficient balance |
| 403 | Invalid plugin key / missing permission / cross-plugin operation rejected |
| 404 | Original transaction not found (on refund) |
| 429 | Plugin rate limit hit |

> For the detailed integration guide, see [`技术文档/13_开放API与第三方插件接入.md`](./技术文档/13_开放API与第三方插件接入.md)

---

## Installation and opening

1. Put the whole plugin folder under `custom_nodes/ComfyUI-Ranking` of the ComfyUI instance you use, without an extra nested folder of the same name.
2. Restart that ComfyUI instance after first installation, then refresh the browser.
3. Open the community rankings from the sidebar. The plugin uses the host service and does not need its own local port.

---

## 📝 Update History

### 2027-01-01

- Fixed some images and audio failing to upload during publishing while only showing "Operation failed": images the browser cannot identify (such as files dragged in from other apps) are now recognized automatically and compressed and uploaded normally, and task reference images of this kind also preview correctly; animated image limits for tasks and appeals are unified with the cloud at 50MB, and music prompt audio only accepts supported formats so unsupported ones are no longer uploaded; the workflow file upload limit is raised from 10MB to 50MB so larger workflows publish normally, and selecting a file over 50MB shows a prompt right away (takes effect after redeploying the cloud).
- Fixed the wrong workflow file staying selected when picking another one: choosing a file that is not a .json workflow file or is over 50MB now clears the previously selected file and hint, avoiding using the old file by mistake.
- Redesigned the private chat layout: the wide layout shows dates, last-message previews and unread badges in the conversation list, while the narrow layout uses a horizontally scrollable avatar strip at the top; selecting no conversation shows an empty state and hides the composer, messages anchor to the bottom with clearer time separators, your own messages use blue bubbles with white text, and the composer and send button were reworked with the permanent textarea scrollbar fixed.
- Light mode support while keeping dark mode intact: tabs, card titles and ratings, publish buttons, task statuses, dialogs, toasts and system controls now adjust text and background automatically with ComfyUI's light/dark theme, so nothing turns unreadable or keeps dark scrollbars in light mode; cards, search boxes, selects, inputs and dialog panels now use a lighter content background in light mode, while dark mode stays unchanged.
- Fixed "upload failed" when publishing an image even though a picture was chosen: the local size limit went from 50MB to 200MB, so very large screenshots packed with workflow metadata compress and upload normally; animated images are checked separately against the cloud limits for file size, edge length and pixel count, and other images are still compressed before upload.
- Large cloud file downloads now run over several connections at once, so data files over 50MB download faster the first time; existing cache reuse, recovery of a missing main file and other components stay the same (takes effect after redeploying the cloud).
- When the page sends many requests at once they now queue by importance: quiet background refreshes and unread message checks go to the back, while what the user is doing gets priority.
- After a list opens, cover images that have not scrolled into view yet are downloaded in the background when idle, so scrolling shows them right away; switching pages stops the work.
- Real ComfyUI testing shows the ranking list (at most 23 cards) scrolls smoothly, so we did not switch to rendering only the cards on screen; full cards and keyboard control stay.
- Images and videos you have seen open faster next time: the browser first checks whether the file changed, uses the local copy if not, and does not re-download within a day; resuming a video also detects an updated file.
- Large images are now downloaded in several segments at once for speed, with automatic retries on failure; if the server does not support segments or a segment fails, it falls back to the original single connection, so display is unaffected.
- The sidebar now adapts its layout to its own width, so spacing and buttons fit narrow panels better; after the connection comes back, the ranking currently on screen refreshes automatically (not on detail pages, hidden pages or right after a failure while waiting).
- Buttons at the top and stats on cards now use a shared set of line icons instead of emoji, which stays tidy across themes and zoom levels; cards, task states and dialogs now follow the theme colors for consistent light/dark switching.
- The automatic check tool now verifies that files referenced between pages and the functions they expose really exist, so a missed change cannot leave the page broken.
- Uploads over 8MB now go in several parts at once: after a dropped connection or a partial failure, retrying continues from the parts not yet uploaded instead of starting over; if the cloud already has the same file, nothing is uploaded again and it finishes right away (takes effect after deploying the new cloud version).
- When multi-part uploads meet an older cloud, a dropped connection or a service error, it automatically falls back to uploading the whole file at once as before; clear problems such as a wrong format or size show a prompt directly without re-uploading. Video uploads with progress bars in posts and prompts keep the original method.
- Private chat is faster: while the chat window is open it checks for new messages every 3 seconds and only fetches messages after the last one; returning to the page or focusing the window refreshes immediately, and the private chat badge at the top is checked every 5 seconds. Fetching only new messages takes effect after deploying the new cloud version; an older cloud automatically reads the full history each time.
- Added a private message sound: a chime plays when a new private message arrives, once per batch and never for your own messages; it can be turned off separately in settings and is independent of ranking animation sounds.
- Notification unread checks pause while the browser tab is hidden and refresh immediately when returning to the page.
- Every publish page now accepts files dragged straight onto the page: resource publish images and workflow files, forum images/videos/audio, prompt images/videos/covers/audio, and task reference images can all be dropped without clicking the upload button first.
- Multi-image uploads are unified at up to 9 images with the first image as the cover: resource preview images and task reference images (previously 6) now allow up to 9 with drag reordering; task deliverables and dispute evidence are also capped at 9 images.
- The creator ranking nickname link now covers only the avatar and nickname text: clicking the blank area to the right of the name no longer opens the profile, while clicking the rest of the card still expands or collapses details.

### 2026-12-31

- Open API deduct/refund request IDs are now required: retrying the same ID with the same content returns the original transaction and balance snapshot, changing the content returns a conflict, and an abnormal result record stops processing; a missing or invalid ID is rejected outright. Older requests sent without an ID need their transaction records and balance checked first — a new ID cannot recover them.
- Read-only verification after the cloud production deployment: the new tip record table and dispute media record table exist with row-level security on, and public/anonymous roles have no access; health check, admin console, mobile site, API docs and the updated static files all work, and a hard browser refresh shows no errors.
- Fixed access to dispute evidence media: only people involved in the dispute can read it; expired or unauthorized access is rejected, and the response is not cached and does not send the referring page address.
- Fixed anonymous tip privacy: public rankings, the recipient's transaction list and notifications no longer reveal the real account, and anonymous and named tips are counted separately.
- Fixed duplicate submission of the four kinds of tips: a request ID makes sure one tip is charged only once, and reusing an ID with different content shows a clear conflict.
- Fixed withdrawal rejection or cancellation: authorized admins can reject and users can cancel, restoring the balance, frozen amount and system fee together; repeating the action does not credit twice.
- Fixed gaps in the media lifecycle: upload ownership, per-account quota and upload retry state are recorded, publishing/editing/deleting keeps media references in sync, and unreferenced cleanup with shared-use protection is available (scheduled cleanup not yet wired in).
- Fixed install source consistency for Git installs: only the repository and version the user confirmed is cloned, mirrors are no longer swapped in silently, and a failed install never overwrites an existing folder.
- Fixed origin checks for local media and install endpoints: outside sources and requests from non-local web pages are rejected, browser requests must use the JSON content type, and local command-line calls without an Origin keep working.
- Related technical docs were updated in sync; items waiting for the maintainer or deployment side — production moderation policy, Open API request IDs, command-line interface scope and object storage lifecycle — are recorded as they are.
- Checked the cloud production Space runtime logs, build context, default connection pool settings and one restart; after the restart the health check, public read-only endpoints and static files stayed normal, with no changes to production config or data.
- Finished the real-host online, production read-only and controlled baseline checks for the remaining plan items: eight rankings load/paging/hard-refresh 304, error feedback matrix, keyboard and accessibility tree, themes and viewports, local performance stats, production six-list ETag/304, media Range read-only, real-host install and isolated self-update branches; the full frontend gate honestly records 7 existing test fixture failures out of 166 groups, with no changes to business code, tests, production config or data.
- With the user's confirmation, only 7 existing test fixtures/expectations were adjusted to match the current implementation (last-page paging confirmation, profile cache read count, synthetic dependencies and route table, retry button in the failed state, task appeal unknown-result lock, tip event listener), with no business code changes; the 7 targeted checks and the full frontend gate rerun all passed (166 groups, 0 failures).
- The cloud production database now uses a dedicated least-privilege runtime role with row-level security enabled only for that role; the connection config was updated and verified after a restart, the health check passes, and the app connection and permission boundary behave as expected.
- Synced 8 existing frontend test fixtures, expectations and static checkers to match the current implementation (profile/tip session dependencies, tip request IDs, admin dictionary key count and admin local mapping check), with no business code changes; targeted checks and the full frontend gate rerun passed (166 groups, 0 failures).
- Verified both branches of real ComfyUI host restart self-update — success and pre-commit check failure: on success, non-cache files match byte for byte and update state is cleaned; on failure, the old version stays with the pending state kept. Also verified a new temporary folder through a local admin share with real UNC/SMB and explicit ACLs (install/update/permission-denied keeps old version/retry after removing the ACL succeeds), then removed the temp folder and shut down the host; production shares and folder permissions were not touched, and PAC/authenticated proxy/enterprise CA, physical disk failure and mid-transaction host rollback still need verification.
- Fixed unreferenced media cleanup not running on its own: the cloud `media_cleanup` periodic task is wired into startup/shutdown, runs every hour by default on its own thread, and shutdown waits for that thread to finish.
- Fixed leftover theme variables: the theme colors in the UX enhancement now map to the ComfyUI host's light/dark variables with a dark fallback, and the root no longer forces dark mode; added a browser-free regression test.
- Cloud admin console third-party plugin management additions: admins can view/copy a plugin's full key again (lists and details stay masked, admin responses are not cached, audit logs never record the key); per-plugin totals of deductions/refunds, today's usage, daily quota and paged transaction history; search by name/description and filter by enabled state. Takes effect after deploying the cloud routes and admin console files.
- Fixed image upload failures when publishing in discussion and prompt sections: the local decoding budget is widened to a max edge of 32768 and 128×1024² pixels, and BMP plus AVIF/HEIF file signatures are recognized, so high-resolution phone photos, long screenshots and AVIF images compress and upload normally; the 5MiB output limit stays the same.

### 2026-12-30

- A cloud production deployment without a valid database connection now fails clearly at startup, avoiding accidental use of temporary SQLite data; sensitive config values in admin maintenance script output are masked.
- When like, favorite, rating, comment, resource purchase/delete/refund, tip, prompt purchase, follow, settings save or DM send hits a rate limit, the message now says the action was rate-limited or the service is busy instead of a vague failure; text status, timeout, offline or unknown results still show the result-unconfirmed message as before.
- When install, purchase, tip, wallet or code-sending operations get a self-contradictory success reply, it is treated as a read failure or unknown result, instead of continuing wrong steps or showing a wrong balance.
- Login service errors are now classified correctly by numeric status code, and text status is no longer misread as service temporarily unavailable.
- When profile data, post-login profile load, post or prompt details, and Skill install results get a self-contradictory success reply, it is treated as a read failure or unconfirmed, so wrong profiles or details are not shown and install is not falsely reported as successful.
- When a task detail already has cached content and the refresh fails, it now says cached content is still shown plus the specific reason, instead of only a vague hint, and never shows the raw server or exception text.
- In the English UI, the easter egg page title, operation hints, speed labels and sidebar footer no longer show fixed Chinese; the company name and easter egg title follow the language switch.
- The accent color and hint text of the purchase and delete confirmation prompts now use the shared theme colors instead of fixed inline colors.

### 2026-11-30

- When saving top-up, withdrawal or image moderation settings is rate-limited, it clearly says the action was not performed and can be retried later.
- When image moderation settings save successfully but the read-back is rate-limited, it says the save result needs confirming instead of falsely reporting a write failure.
- When the sign-up avatar uploads fine but saving the profile is rate-limited, it clearly says the avatar was uploaded instead of wrongly saying the upload failed.
- When the sign-up avatar uploads fine but the profile save result is unknown, it suggests checking personal settings first instead of uploading again.
- When login, sign-up, top-up, withdrawal, task submission or appeals get a contradictory success reply, it is treated as an unknown result instead of a false success.
- When reading the profile before requesting a withdrawal code fails or is rate-limited, it is no longer misreported as the code sending being rate-limited.
- When the withdrawal code sending result is unknown, the button stays locked and suggests checking the mailbox first, avoiding duplicate sends.
- Busy-request errors during top-up, withdrawal and avatar saving now show a separate message instead of being misreported as rate limiting.
- Appeal submission stays locked when offline or the result is unknown, so users do not think it failed and submit twice.

### 2026-11-29

- When switching sort order and the backend returns an empty result, search no longer stays stuck loading.
- Switching sort after returning from a detail page no longer lets an old refresh interrupt the new load or cause duplicate requests.
- When loading the next page of tasks, discussion or prompts fails, it now says the network is down or the cloud is unavailable, instead of wrongly claiming there is no local cache.
- When an install request is clearly rejected before starting, it shows the specific reason and allows retry; a dropped connection still keeps the result unknown to avoid double installs.
- When loading tasks, discussion, post details or prompt details fails, the local cache is kept and the specific reason is shown; paid prompt content still stays hidden.
- When the login token expires, rankings prompt to sign in again only once, and failed loads can still be retried in place.
- When tipping or buying a prompt is too frequent, it clearly says this attempt was not submitted and allows a manual retry; unknown results such as dropped connections stay locked to avoid double charges.
- When code sending, sign-up, password reset or account recovery is too frequent, it clearly says to try again later; if sign-up succeeds but auto login is rate-limited, it says the account was created and can be signed into manually later.
- When image, cover, video or audio uploads are too frequent, it says the current file was not uploaded; failures after saving started still follow the existing result-confirmation rules.

### 2026-11-28

- When tasks, discussion or prompts fail to open, you can retry right where you are.
- Fixed an old load result overwriting the screen when returning to the ranking after opening a detail or publish page.
- When switching tasks, discussion or prompts, late results from the old ranking no longer overwrite the new view.
- After opening a detail or publish page, earlier loads from these three rankings no longer overwrite the view when you return; paging continues instead of jumping back to page one.
- Fixed tasks, discussion and prompts sometimes being unable to load more pages after opening a detail and going back.
- After returning to a ranking, a search unfinished while hidden continues looking through later pages.
- Switching sort after returning from a detail no longer lets an old load block the new sort or interrupt paging.
- Once a list has reached the end, the "cannot load more" button no longer appears.

### 2026-11-27

- The first open of tasks, discussion and prompts is no longer blocked by an earlier empty result.
- Retrying a failed ranking load now prefers cache that is still valid.
- When a creator search has no results, a failed refresh keeps the original empty message.
- Refreshing discussion and prompts keeps the already loaded later content and the current page number.
- Searching tasks, discussion and prompts no longer makes one extra empty-page request at the last page.
- Manual refresh of the three rankings no longer uses the short wait time meant for background refreshes.
- A failed background check of the old sort order no longer keeps popping up messages.

### 2026-11-26

- Added timing records for startup, ranking switches, cache and installs so speed can be compared later.
- Added support notes for Windows versions, with untested environments marked separately.
- When an install starts writing to the folder, plugins and skill packages show the same stage.

### 2026-11-25

- Added compatibility for tip failures caused by old transaction records, keeping the original balance and history.
- Fixed the tail-end check of recipient accounts in existing transactions, so normal tips are not wrongly rejected.
- When tasks, discussion or prompts return empty content after switching sort, the current cards stay instead of flashing blank.
- Tidied where project materials live, making the root folder cleaner and keeping unrelated files out of synced files.

### 2026-11-10

- When resource data is damaged, fetching and updating pause so an old price is not reused.
- After ComfyUI exits unexpectedly, the next start cleans up leftover ZIP extraction folders that are confirmed to be ours.
- Fixed some time zones adding a year of age one day before the birthday.
- Prompts without a cover now show a placeholder directly, reducing repeated loading when switching rankings.
- A forced refresh while offline now skips cache checks it does not need.
- Fixed wrong install folder names shown when a repository address carries a query or fragment.
- When a data file waiting to sync is damaged or missing, the recovery record is kept so an old version cannot overwrite it.
- After a private ZIP self-update is interrupted, restart cleans up extraction leftovers that are confirmed to be ours.
- Before restoring cloud data, the remote version is checked first so an old copy cannot overwrite synced records.
- After a ZIP download or install is interrupted, the temporary download file is cleaned up automatically.
- When a ranking refresh fails, the reason is shown and you can retry right away.
- Today's hot list sorts by today's views and drops yesterday's data automatically when the day changes.
- Installing from an empty Git repository keeps the current version and reports the install as failed.
- Tip notifications follow the interface language and keep special characters in nicknames.
- After the day changes, opening a ranking again refreshes from the network; offline you can still view the old list.
- ZIP packages that contain only folders are rejected, keeping the installed version.

### 2026-11-07

- Rankings now say whether the network is down, requests are too many or the service is unreachable; a failed refresh keeps existing content, and a failed load-more can be retried in place.
- A failed creator search shows the reason; local matches are shown if available, otherwise you can retry in place.
- When switching sort in tasks, discussion or prompts fails, the preview stays and you can retry right away; paging continues after the new list loads.
- Fixed the verification code being used up early when sign-up or password reset input has a format error.
- Fixed old lists still showing after switching sort following a recommendation publish or edit.
- Fixed top-ranked content being missed when switching sort with a large ranking.
- Task publish errors now mark and jump to the right field; keyboard use continues after deleting a reference image.
- Opening task, discussion and prompt details by keyboard returns focus to the original card on going back.
- Fixed Windows overwriting an old plugin just because the repository name differs in case; self-update now applies after restart.
- Fixed ordinary plugin clones failing on Windows when the install path is too deep.
- Fixed self-update failing for plugins in deep Windows folders; after download it still applies on restart.
- After a Windows self-update rolls back to the old version, startup works normally and an empty backup folder still in use is cleaned up later.
- After a successful Windows self-update, the new version starts even if the old backup is still in use, and the backup is cleaned up later.
- If ComfyUI quits while downloading a plugin on Windows, the next start cleans up temporary folders left by downloads confirmed stopped.
- Cancelling again after a skill install preparation failure still cleans up temporary files; keyboard cancellation keeps the result view usable.
- Fixed a failed cloud backup write possibly damaging the previous backup; a missing main file can be recovered from a valid backup.
- When user data is damaged, login and profile edits pause so an old password or old login state cannot become valid again.
- Accounts that changed their password after this update keep the old password and old login state invalid even if restored from an older cloud backup.
- Tightened address checks for workflow downloads; image moderation only accepts a valid result that matches this upload.
- With image moderation on, uploads pause when the service is unavailable; concurrent checks no longer share the same remaining slot twice.
- Fixed how Aliyun image moderation is submitted; it will be enabled after verification with the real service.
- After a brief network drop, rankings can be retried right away; failures while changing task state or sort order can still be retried.
- Task notifications such as accepted orders and acceptances follow the interface language; task updates and payments now have message text and can open the task detail from the title.
- Expired-task refunds and appeal decisions show amounts in the interface language and can open the task detail from the notification.
- Keyboard use continues while clearing cache, and focus returns to the original button when done.
- When publishing discussion or prompts, missing images, videos, covers or audio jump to the right control and keep the hint.

### 2026-11-03

- Fixed discussion videos needing to reopen the detail for first playback; playing and seeking work while caching.

### 2026-10-31

- Updated security-related dependencies to fix known issues.
- Fixed discussion and prompts being unable to load further down after switching back.
- The cloud console now has image moderation settings to view status and turn it on or off manually.
- Fixed startup still reporting success when the database structure is abnormal.
- Fixed database connections not being released promptly after a failed service check.
- New business data tables now have access protection enabled by default.

### 2026-10-30

- Discussion now supports music posts with up to 9 images, the first image as cover, and audio up to 100MB.
- Fixed publish pages becoming unusable or unable to go back after the sidebar is collapsed.
- Publishing in discussion and prompts now accepts local images dragged into the upload area.

### 2026-10-22

- Fixed plugin update package pre-caching failures.
- Fixed the banner overlapping buttons on the right at some sidebar widths.
- The top bar stays on a single line even when the sidebar is narrow.

### 2026-10-21

- Restored the layout of top title, centered banner and right-side message entry, keeping the round avatar.
- Fixed "you've reached the end" appearing in the middle of a list.
- Fixed the direction and position of the before/after image slider so other page styles do not push it around.
- Fixed retry after a failed refresh still showing old results and old buttons firing twice.
- Manual refresh failures in tasks, discussion and prompts keep the content and show a message.

### 2026-10-20

- Hardened maintenance script protection so unrelated service secrets are not passed in.
- Fixed cleanup after a failed prompt copy, keeping keyboard focus in place.
- Fixed abnormal percentages in install progress.
- Completed Chinese/English display for personal settings and the tipping leaderboard.
- Fixed keyboard focus being lost after sending a comment.
- Fixed keyboard focus being lost after a successful load-more retry.
- Account forms with input errors keep the hint and move focus to the right field.
- Creator trend charts are clearer and follow theme and animation settings.
- Reduced repeated downloads when the prompt list content has not changed.
- Made the top ad banner smaller and removed extra vertical space.
- Made the top-right avatar smaller and aligned with the buttons in the same row.
- Improved keyboard flow after personal settings and follow actions.
- Fixed keyboard focus being lost after switching lists in the profile center.
- Fixed task deadline display in the profile center so the same day is not shown as ended early.
- Unified Chinese/English time display in direct messages.
- Fixed the wait being skipped when requesting a verification code twice at once.
- Fixed keyboard file selection being unusable after deleting a video or audio file.
- Fixed keyboard focus being lost after adding or removing prompt tags.
- Improved the empty-result message on the task ranking for screen readers.
- Fixed names, descriptions and prices not updating promptly after a ranking refresh.

### 2026-10-19

- Fixed notification time sorting, and date format now follows the interface language.
- Fixed sort options displaying abnormally when reopening a ranking.
- Search and returning to a ranking now keep the sort, task state, and the prompt module and category choices.
- Ad details follow light, dark and high-contrast settings, and long text or large images no longer stretch the window.
- Improved keyboard control, progress and volume for videos, and playback speed can be fully chosen in narrow windows.
- Mobile pages support zooming, and load failures show messages in the chosen language.
- When an action result is not confirmed successful, the ranking cache is kept, so content is less likely to disappear after going offline.
- Fixed videos continuing to play or download after closing; they now stop when leaving the page or switching accounts.

### 2026-10-18

- Follower/following counts still show when the list is hidden.
- Fixed old data still showing after refreshing following a comment or rating.
- Fixed creator follower counts showing old values after follow/unfollow.
- Improved retry after a failed list load, keeping usable existing content.
- Fixed tasks, discussion and prompt lists still showing old content after an action.
- Sped up saving and clearing when there is a lot of cache.
- Fixed old content reappearing after a ranking refresh and old data being kept repeatedly.
- Fixed incomplete display of old creator ranking cache, keeping other cache and acquired records.
- Improved creator search and sort switching, preventing new search results from being treated as the full ranking.
- After installing, you can open the target folder to check files and results.
- The repository source is shown before install, and a changed address prompts a refresh to avoid the wrong folder.
- Installs show the downloaded size and average speed when available, without guessing when the total is unknown.
- Improved the cancel-install button text in the light theme.

### 2026-10-17

- Improved waiting during service startup and shutdown to reduce stalls; shutdown finishes ongoing preparation first. A normal shutdown no longer syncs twice, cancelling still allows finishing again, and one failed shutdown step no longer blocks the rest.
- Cancelling a resource publish, edit or delete waits for the content being saved; shutdown waits for pre-caching to finish.
- Cancelling DMs, notifications and announcements waits for background work to finish, and shutdown completes saving messages and read state.
- Discussion and prompts process content in the background, and cancelling or shutting down waits for saving, comments and stats to finish.
- Resource lists, likes/favorites and public comments now run in the background, and shutdown waits for stats, comments and notifications to finish.
- Manual update checks and cache refreshes now guard against overlap, and cancelling waits for file saving and download cleanup to finish.
- Wallet queries, purchases, refunds, tips and withdrawals run in the background, and cancelling or shutting down waits for saving to finish.
- Improved top-up orders and payment status checks, and cancelling or shutting down waits for ongoing work to finish.
- Improved discussion tips and prompt unlocking to reduce UI stalls; shutdown waits for the action to finish.
- Improved task publishing, order taking and acceptance, and cancelling or shutting down waits for results to be saved.
- Improved permission checks before downloads, and cancelling or shutting down waits for the check to finish.
- When a download is cancelled or the service shuts down, it waits for preparation to finish and cleans up unsent files and connections.
- Version checks now limit content size and wait time, and clean up connections on errors.
- Image, video and audio reads now guard against overlap, and cancelling or shutting down waits for downloads and file reads to finish.
- Network address resolution now limits concurrency and wait time, waits for work to finish after cancellation, and says to try again later when busy.
- Media files are checked again before sending starts, and reading stops if the file was replaced or changed, avoiding content that does not match the file info.
- Sending images, audio and video now has a wait limit; a long unresponsive connection cleans up files and ends delivery.
- The top-up dialog opens immediately and the balance updates after; closing it or signing out no longer lets a late result reopen it.
- The withdrawal dialog shows a loading state immediately to reduce repeated waiting; the form appears after confirming the latest balance, and closing it no longer lets it reopen.
- Tipping creators, posts and prompts shows a loading hint immediately; closing it no longer lets an old request overwrite a reopened dialog.
- Buying a prompt shows a loading hint immediately and the buy button appears after confirming the latest price and balance; closing it no longer lets an old request reopen it.
- Background image cache syncing is steadier, keeping the original background when an image is too large or cancelled midway.
- Settings now has local performance stats, off by default; when on you can view timings and cache usage, and nothing is uploaded.
- Plugin management runs in the background, and cancelling or shutting down waits for saving; key and permission updates are less likely to overwrite each other.
- Improved reading and saving of version info, ads and admin settings to reduce waiting and stalls.
- Added duplicate-charge and refund protection for third-party plugins; retrying the same operation returns the original result.
- Strengthened content submission checks with clear messages when content is too large, receiving times out or the service is busy; when confirmed not submitted, you can edit and retry.

### 2026-10-16

- Collapsed resource cards no longer load full details early; details load on expand and are reused, reducing list work.
- Fixed old pages overwriting new content when reading cache, keeping data just saved by other pages.
- Unified the required-field asterisk so it is not translated as "any"; updated the Skill install instructions.
- Loading placeholders follow light/dark themes; view tracking is skipped when browser storage is restricted, avoiding interruptions.
- Fixed Skill installs and workflow downloads not using the system proxy, and reduced download failures from long install paths on Windows.
- Install helper files are kept in one place instead of being scattered in plugin and target folders.
- Skill installs let you choose the target folder and confirm after a preview; only repository root addresses are accepted, the full content goes into a folder of the same name, and no specific readme file is required; availability is checked first, unclear results are verified first, and expired temp files are cleaned up automatically.
- Fixed workflow file upload failures and some workflows being undownloadable; strengthened dispute evidence image checks, keeping input when upload fails.
- Fixed files being closed early when an upload is cancelled, and shutdown now waits for background uploads to finish.
- Improved third-party plugin service response, reducing how much background work affects other actions.
- Fixed broken avatars in discussion, prompts, tasks and comments, keeping a usable fallback avatar.
- Improved avatar and background display in DMs, notifications and creator pages, keeping usable content when an image fails.
- Reorganized local folders: backend programs are gathered under "后端文件" and UI files stay under "前端页面".
- Improved log privacy, avoiding full download addresses, local paths and verification code recipients, and splitting workflow download failure reasons.
- Reduced how much verification code sending blocks other requests; busy states show a prompt promptly, and cancelling or shutting down waits for background read/write and sending to finish.
- Login, sign-up, account recovery, password reset and login-state checks now prompt promptly when busy, and cancelling or shutting down waits for background work to finish.
- Provided complete local and cloud update packages, with install instructions and a file list.
- Reorganized the changelog, restored historical dates, and moved detailed technical records into the technical docs.

### 2026-10-15

- Provided a combined local and cloud update package for one download.
- Added install instructions and a file list for updating local and cloud separately.

### 2026-10-14

- Fixed abnormal date display; transaction times in the profile center show in local time.
- When a prompt price cannot be confirmed it shows "unknown" instead of being marked free.
- Unified the look of top-up, withdrawal, tipping and the profile center, and dialog titles scale with text size.
- Improved image preview, drag sorting and deletion when publishing, and keyboard use continues after deleting.
- Improved ranking loading, empty, failure and "load more" states, reducing page jumps and focus loss.
- Charts now adapt to light/dark themes, small windows, large text and reduced animation, with text descriptions and failure messages.
- Fixed images taking long to load, not showing after going back, and old backgrounds failing to restore.
- Strengthened avatar and background image checks so temporary previews are not saved by mistake, while clearing the background still works.
- Withdrawal codes go to the user's own bound mailbox; closing the window or signing out no longer updates the old window.
- Added cloud configuration notes and checked account, email, image moderation and storage settings.

### 2026-10-13

- Settings now shows keyboard shortcut help and a combo-key switch, off by default, reducing conflicts with ComfyUI shortcuts.
- Settings switches are back to single-row height; at most three toasts show at once, keeping the newest.
- Comment drafts are kept when sending fails, avoiding duplicate submits and accidental sends when confirming with an input method.
- A failed online refresh keeps existing ranking content, reducing waiting when switching offline.
- Fixed sorting by task amount and deadline, and improved how search, filter, refresh and paging work together.
- Improved image cropping, dragging, background restore and large-image viewing so an old image cannot overwrite a new choice.
- Unified the look of discussion, publish pages, settings, prompt lists and task details, and improved small-window layout.
- Prompt card long tags, stats and avatars are tidier; task reference images and result images show separately.
- Improved cache clearing so loaded content is kept when saving fails.
- Install and workflow failures keep a process record showing time, progress and error messages clearly.
- Improved cleanup after cancelling an install, checked cloud login config, and tidied help docs and update checks.

### 2026-10-12

- The top account entry is now a round avatar without the name; creator cards no longer have a duplicate "expand details" row.
- Kept the current bright look of creator background images.
- Fixed DMs needing two opens to clear unread and sign-out needing two clicks to take effect.
- Improved DM and notification display and keyboard use in Chinese/English, light/dark themes and small windows.
- Settings, notifications, login and publish forms load when opened, reducing the first-open wait.
- Publish forms can be left while loading or after failure, and an old request cannot reopen them after leaving.
- Improved offline ranking switching and ad cache display, continuing to use existing content when the network fails.
- When cache space is short or saving fails, loaded data is kept so valid existing content is not overwritten.
- Improved sound cleanup after finishing or failing, and audio is no longer prepared early when sounds are off.
- Install write failures, busy folders or dropped connections protect the old version and clean up temp files.
- Toasts pause auto-close while hovered or focused by keyboard, and clean up promptly after closing.
- Fixed saving and confirmation messages for the moderation switch in personal settings.
- Failed loads let you copy the request ID, and interrupted installs or downloads no longer show misleading results.
- Improved log privacy, checked loading speed, and updated the optimization plan, release packages and deployment notes.

### 2026-10-11

- Improved accounts, email verification codes, account recovery, direct messages and notifications.
- Fixed DM and notification entries failing to open, avoided duplicate sends, and made the send result clear.
- A wrong password now clearly says "wrong account or password", distinguishing rate limits, input errors and network problems.
- Notification titles jump back to the right ranking and expand the item, removing the duplicate arrow button.
- DMs and notifications show separate unread hints and update promptly after signing in.
- Fixed old prices and zero-amount deposit records breaking the plugin and task rankings.
- Improved local proxy detection and ad image downloads, showing cached images first.
- Unified manual and auto paging, fixing old results overwriting the current page when switching rankings, searching or refreshing.
- Improved narrow-sidebar tab layout, language switching and search response; the UI still works when the browser cannot save settings.
- Simplified keyboard shortcuts so they only respond in the right controls, reducing conflicts with ComfyUI.
- Completed Chinese/English messages for admin login, logout, withdrawals, disputes, versions, categories, ads and plugin management.
- Admin dialogs support keyboard switching, closing in order and returning focus; fixed a 0% ruling being submitted as 50%.
- Improved admin forms, uploads, permission settings and key copying so old pages no longer interfere with new actions.
- Install failures now distinguish a busy folder, missing permissions and a full disk, keeping the old version on failure.
- Added ranking troubleshooting info, improved log privacy, and checked release files and deployment notes.

### 2026-10-10

- The admin UI now supports reduced animation and high contrast, with complete Chinese/English navigation and keyboard switching.
- Admin scripts support Enter to submit and keyboard output viewing, preventing repeated runs and large output slowing the service.
- Shutdown waits for accepted work to finish before completing saves.
- Admin save, upload, delete and script runs must confirm success and no longer falsely report success on errors.
- Admin logout or page switches clean up old content so old requests cannot update a new page.
- Drafts edited later are kept during saving, and ad uploads, version saves and plugin management actions are coordinated.
- Improved creator card load and collapse smoothness, preparing details on first expand.
- Rankings sort by what was read this time, and read failures are shown differently from truly empty lists.
- Failed ad config reads keep the cache; failed first downloads and backup restores protect the original files.
- Installs are only confirmed after an explicit result; cancelling cleans up related work and keeps a valid version.

### 2026-10-09

- Appeal, application and return submissions use the content at click time, so new input during waiting is not overwritten.
- Task delete, order taking, confirmation and return must confirm success; old actions are no longer processed after switching pages.
- Result files can be submitted only after all uploads succeed, keeping existing content when an upload fails.
- Fixed task tip amount checks and duplicate-tip detection across different items.
- Improved required, length and input-method hints for task comments, keeping input on failure and stopping old reads after leaving.
- Dispute dialogs now share the theme and keyboard support; narrow-sidebar toolbars are more compact.
- Settings or background read errors no longer block the sidebar, and failed ad reads keep existing images.
- Install failures now distinguish the cause; unclear results remind you to check the target folder before retrying.

### 2026-10-08

- Closing sign-up or personal settings now also closes the crop window, and choosing images repeatedly uses only the latest choice.
- Fixed crop failures and mismatches between background preview and saved result; profile and privacy settings are confirmed and saved together.
- While verification codes, account recovery and image processing are waiting, old results no longer overwrite the new form.
- Improved creator list loading, cleanup, theme and keyboard use; charts can be retried after failure.
- Comment send, delete and reply must confirm success, keeping input and the reply position, and stopping old actions after collapse.
- Dispute evidence images can be opened by keyboard, and the preview is cleaned up after leaving.
- Image and video download, reading, writing and cleanup run in the background, reducing UI stalls and duplicate downloads.
- Strengthened checks on video length, playback range and file completeness, preventing incomplete content from showing.
- Ads show the real cached image first and replace it after the new image downloads.
- Cache clearing no longer interferes with downloads, with improved progress and failure feedback.
- Strengthened checks on install requests, archives and download redirects, stopping promptly on abnormal files.
- Improved workflow transfer, profile saving, daily tasks and cleanup on shutdown.
- Fixed rankings still sorting by old data after content updates or restores, and improved maintenance checks.

### 2026-10-07

- Improved workflow downloads and file checks, stopping promptly on interruption or errors so large data does not slow the service.
- Fixed workflow file uploads, and downloads now check the resource source and access permission first.
- Private repository keys are only used for the matching resource and are not sent to other sites through download redirects.
- Fixed upload and read locations disagreeing with a custom storage repository, and added a separate cloud address setting.
- Rankings reuse existing data when content has not changed, reducing repeated downloads.
- Failed or interrupted installs can restore the old version, and the same folder is no longer overwritten by two installs at once.
- Installs, backups and cleanup run in the background, and cancelling does not wrongly delete other folders or finished installs.
- Cleanup continues after a failed resource delete; old page results are no longer processed after publishing or switching accounts.
- The submitted content is fixed during publishing, so edits while waiting cannot make info and files disagree.
- Improved image sorting, deletion, preview and keyboard use, and the cover matches the actual upload order.
- Choosing a video or cover repeatedly keeps only the latest choice, and switching prompt category clears content that no longer applies.
- Strengthened size and format checks for images, audio and video, compressing per image and avoiding repeat processing.
- Publish forms share the theme, field names and required hints, and can still be edited after a failure.
- Tidied upload and media processing programs, and improved install checks for different systems and runtimes.

### 2026-10-01

- Background DM refresh keeps the conversation, keyboard position and scroll position, and reading history is not forced to the bottom.
- DMs and notifications follow themes and narrow sidebars, with improved loading, failure, paging and keyboard use.
- Fixed conversations mixing between similar accounts; announcements are deduplicated with prompt unread counts, and expired announcements no longer show.
- Signing out or switching accounts clears private content so old messages, profiles and unread counts cannot come back.
- Chat text and drafts are not saved in the browser; sending goes to the chosen recipient and keeps text typed later.
- Temporary login, remember-me and multi-tab switching stay consistent, and resetting the password invalidates old logins.
- Failed profile, privacy and follow saves no longer falsely report success, and repeated follows do not resend notifications.
- The profile center shows local works and acquired content first, keeping usable data when part of the read fails.
- Viewing other profiles no longer reads the wallet, contact info is visible only to the owner, and disputes are visible only to the people involved.
- Task details show a cached preview first and enable actions after confirming online; signing out clears application data and its dialogs.
- Improved comment saving, delete permission and count display, and fixed mismatched task comment avatars and abnormal tip entries breaking the page.
- Likes, favorites, tips, refunds and deletes are guarded against repeats, and lists and stats update promptly after success.
- Payment QR codes are generated locally, and payment info is no longer sent to third-party image services.
- Top-up and withdrawal check the latest balance and do not resubmit while the result is unconfirmed; closing stops old requests and countdowns.
- After a tip arrives, a failed notification or stat no longer falsely reports the charge failed; money protection under concurrent actions is stronger.
- The about page opens immediately and checks the version in the background, and personal lists, followers and avatars have better theme and keyboard support.
- Fixed cache clearing wrongly deleting ads, backgrounds and acquired records, and old data is protected when saving fails.
- Self-update recovers before starting after an interruption; installs check abnormal file names, duplicate files and folder conflicts.
- Ads keep existing images and only replace after both the new config and new image are ready, shortening wait on background failure.
- Improved checks for different runtimes, and added notes on install, accounts and data saving.

### 2026-09-30

- When the browser cannot save data, you can still open offline details from loaded content and sign out.
- Improved Chinese/English text checks and filled in hints for comments, purchases, refunds, personal lists, cropping and image viewing.
- Sidebar, resource cards, task cards, loading and empty lists share the theme, adapting to narrow panels and reduced animation.
- Cards open by keyboard, and dialogs support keyboard switching, closing and returning focus.
- Abnormal content, application data, image addresses and external links no longer break the layout or trigger dangerous actions.
- Abnormal or blank network results do not overwrite valid cache, and failures can be retried in the current ranking.
- Rankings share one cloud failure wait rule, so switching pages no longer retries the connection one by one.
- Creator search keeps results for the same keyword, and task, discussion and prompt searches continue through later pages.
- Archives now check abnormal paths, file names and actual unpacked size, and a failed cached download falls back to the original source.
- Download redirects no longer pass access keys to other sites, and image moderation errors are no longer treated as passed.
- Before install, the target folder, existing folders and version are shown; cancellation is supported, and unclear results do not auto-retry the install.
- Install progress shows time, stage and error reason; after failure you can view the process and copy a valid request ID.
- A failed workflow import no longer reports success; abnormal files are not saved, and a failed write keeps the old file.
- When install state cannot be saved it clearly says unknown, without affecting an install that already succeeded.
- Failed ad reads do not block the UI, and ad details filter dangerous content.
- Toasts, the image viewer and the crop window have better theme, keyboard support and reading hints.
- Dispute evidence images open safely, and failed personal background saves/clears no longer wrongly report a cloud save failure.
- Strengthened log privacy so passwords, verification codes, contact info, money details and full resource addresses are not logged.
- Strengthened plugin access permissions, error messages and maintenance checks, and removed an old access key that had been exposed.

### 2026-09-29

- Ads show cache first and replace after a background download succeeds; details and close buttons follow themes and keyboard use.
- Strengthened source and file checks for images, downloads and archives, keeping the old version when install fails.
- Limited abnormal huge files and too many concurrent actions, improving install, publish and self-update stability.
- Strengthened permission and rate checks for accounts, verification codes, plugin access, deductions and refunds.
- Local install and cache actions only allow legitimate local access, preventing other web pages from calling them.
- Toasts support keyboard use and reading hints, with complete light theme, Chinese/English and reduced animation support.
- Improved cache updates and space clearing; damaged data no longer blocks pages, and only re-fetchable content is cleared.
- Clearer loading, empty, failure and paging states for rankings, and all eight rankings support keyboard switching.
- Old requests no longer overwrite new results when switching rankings, filtering or refreshing, and search and sort now have complete descriptions.
- Improved the payment component, install dependencies and security check notes.

### 2026-09-22

- Fixed slow switching to local cache on poor networks: normal reads that already have cache wait about 10 seconds at most by default, counting queue time and data download
- Fixed expired in-memory cache being cleared early so it still works offline; when cache cannot be saved to local storage, the in-memory data stays available for the current session
- Fixed interruptions or malformed responses being treated as empty data and overwriting cache, avoiding accidental loss of existing content
- Cancelled or queue-timed-out requests are removed promptly and no longer go online later taking up a slot; expired logins and forbidden access still error normally and are not hidden by old cache

### 2026-09-14

- Added the Skill ranking (between plugins and workflows), supporting publishing, browsing, buying and installing skill packages
- Creator cards now show Skill count and download trend charts
- Publishing now offers an "Original Skill" category in both Chinese and English UIs
- The about page now has a "User Guide" explaining install, download location, updates, publishing, buying, refunds and withdrawals in plain words
- Top ranking tab labels now use a rainbow gradient with smooth transitions between neighbors
- Fixed cards never showing "🔄 Update available"; new plugin versions now show the reminder
- Paid and private tools now get update reminders too; a new version after install shows on the card
- Plugin update reminders now show only on the card, not in the message bell, avoiding double alerts
- DM unread counts now show as a red dot on the ✉️ button; the message bell no longer counts DMs and only keeps likes, comments, favorites, purchases, tasks and announcements

### 2026-09-09

- Fixed every page switch waiting again when the cloud is unreachable: the app now remembers the cloud is down and shows existing local content right away for a minute, instead of waiting page by page
- When the page already has content, a failed background refresh waits about 10 seconds at most and no longer slows other actions
- Once the cloud is back it switches to normal networking automatically, and login, publishing, buying and liking are unaffected at any time
- With the cloud unreachable and no local content, the message now says "cloud service temporarily unreachable" instead of "network disconnected" (which made people check their router), in both Chinese and English
- When the cloud occasionally returns empty content, existing local ranking data is no longer wiped and the UI does not suddenly go blank

### 2026-09-08

- Fixed incomplete search results in plugins, workflows and recommendations; all content is now searchable
- Fixed old data still showing after a successful like, favorite, tip or publish
- Fixed lists still showing old content after publishing, installing, buying, posting or creating a task
- Fixed other pages still showing the old avatar after changing avatar or nickname
- Filled in 79 missing English translations; tasks, appeals and discussion no longer show Chinese or code strings in English
- Unified offline messages, no more overlapping toasts, and text follows the interface language
- Creator search is no longer blocked by an unfinished previous search and does not spin forever on poor networks
- Hardened how user-written nicknames, titles, descriptions, comments and DMs display: special characters no longer break the layout and other people's instructions are not executed
- Fixed two security risks in dispute evidence image zoom and the install failure redirect, with the click behavior unchanged
- The cloud is no longer blocked by slow code sending, version checks and script runs; other actions respond as usual meanwhile
- Email verification codes no longer appear in cloud logs, and phone numbers and emails in logs are masked
- Uploads now check size while receiving, blocking huge files immediately instead of dragging down the cloud
- Added per-person per-minute limits for comments, posts, DMs and image uploads to prevent spam
- Filled in 22 missing English translations; tasks, discussion, wallet and profile no longer show code strings in English
- Removed 777 lines of unused old code for two admin pages that had already moved to the cloud console
- Fixed two-finger zoom on mobile making the avatar/cover crop image jump to the edge; the spot under your fingers now stays put
- Nine web hints no longer hardcode Chinese and follow the English switch, and the "already purchased" hint is clearer
- The hint at the top of the avatar/cover crop dialog no longer hardcodes Chinese and follows the English switch
- Fixed a whole row of buttons not working on task details: image zoom and fullscreen, likes/favorites/tips and comments all work again
- Fixed "clear background image" in personal settings not clearing; once cleared, neither you nor others see the image

### 2026-09-07

- Offline no longer shows a permanent red banner at the bottom; lists already say they loaded the last content
- Unified how offline is detected, so no more saying offline while still going online
- Task, discussion and prompt lists now store and read local content the same way, with offline display unchanged
- Fixed published or edited prompts taking a second or two to refresh in the list; new content shows right away
- Opening rankings on a poor network no longer stays blank; local content shows first and the online refresh runs in the background
- Fixed the creator ranking reloading online after clearing the search box; it now shows existing local content
- Shortened wait limits on poor networks: search from about 93 seconds to about 21, rankings from about 93 to about 61
- Fixed queued actions timing out before being sent when many actions start at once

### 2026-09-06

- Fixed the "update available" reminder not showing on the plugin ranking: after a plugin released a new version the list cache missed the version change and the badge never appeared (notifications were unaffected); a version change now refreshes the list and the badge works again
- Fixed the "update available" badge being pushed out of view by long plugin names; it now always shows in full
- Fixed long waits when opening and switching pages offline or with the cloud unreachable: images not stored yet show a gray placeholder immediately and no longer slow the whole page
- Once the network returns, those images show normally without manual action

### 2026-08-31

- Fixed some content reporting "network connection failed" when offline; it now shows what you saw last time
- Fixed old data being cleared automatically and leaving nothing to show offline; old data is now kept
- The admin dispute list also shows its last data when offline

### 2026-08-27

- Added a mobile web version: open in a phone browser and sign in; browsing rankings, likes, comments, tips, DMs, taking orders and the wallet all work (paid content can be bought online but not installed, and publishing is not offered)
- Clarified which mobile page files must be synced with a cloud deployment (see the technical docs)
- Cropping avatars and backgrounds on phones supports finger drag and two-finger zoom, with the desktop unchanged
- A large photo chosen as the sign-up avatar is no longer blocked; it is cropped and compressed automatically before upload (same on desktop)
- Added protection to saving and clearing the page background, so low phone storage no longer errors
- Fixed missing mobile page files blocking the whole cloud service from starting on deployment (now only the mobile page is affected)

### 2026-08-25

- Corrected wrong descriptions of the sidebar implementation and compatibility in the technical docs to match the code

### 2026-08-24

- With no network, rankings and prompts show what you saw last time instead of a load failure
- Offline or with the cloud unreachable, prompt pages open and switch immediately instead of waiting long
- Offline or with the cloud unreachable, the top ad banner shows immediately instead of waiting for the network

### 2026-08-20

- Card load animations on all rankings and lists (plugins, workflows, recommendations, creators, tasks, discussion, prompts) are no longer limited to the first few: cards entering the screen while scrolling or loading more play the entrance animation in turn, without affecting scroll smoothness

### 2026-08-19

- Strengthened access protection for wallets and transaction records to prevent outside direct reading or modification

### 2026-08-17

- An expired login is cleaned up automatically with a sign-in prompt instead of repeated errors

### 2026-08-16

- Fixed uncached images/videos being mistaken for local network addresses and failing to load when using a proxy (such as Clash)
- Fixed an overly strict cloud security policy blocking the plugin sidebar (local access was blocked by cross-origin restrictions)
- Site-wide security hardening: closed an old credential backdoor that could fake any identity; old-format login tokens are invalid and require signing in again
- Fixed task submissions, appeal starts and appeal responses possibly failing to send
- Fixed leftover background listeners after switching language or page making the UI slower over time
- Fixed expired tasks possibly refunding twice when several people act at once
- Strengthened money protection when several people change prices, tip or top up at once
- Improved plugin package download and unpack performance and prevented stalls
- Music prompts can now use images and audio instead of a video to show the result
- Music prompts now choose either a video or images + audio, and picking one clears the other
- Fixed duplicated icons on the prompt publish button
- Uploaded audio is compressed and cleaned automatically, removing possible hidden metadata
- Fixed duplicated icons on the discussion publish title and mode switch button
- Fixed two selections conflicting when publishing a recommendation
- Fixed plugins with cloud files failing to save after editing

### 2026-08-15

- Fixed several duplicated small icons in the prompt publish UI
- Prompt price changes no longer apply immediately; the whole site shows the new price after one day
- Fixed possible double charges when several people buy the same paid content at once
- The originality label on prompt details now reads "Original content" to avoid misleading buyers
- Adding and removing prompt categories is now done by admins in the cloud admin panel; regular users can only filter

### 2026-08-14

- Renamed UI sections: Tools to Plugins, Apps to Workflows, Recommend to Recommendations
- The prompt page now has its own falling-and-stacking load animation
- The prompt category bar now wraps instead of scrolling sideways
- Resource type wording across the site is now unified as plugin and workflow
- Fixed the paid content unlock button being hidden in some cases
- The buying prompt hint now says "Buying", and several duplicated icons were removed
- Prompt publishing now has an originality checkbox, and the detail page shows the originality badge
- Image prompts support uploading several images at once with drag sorting and the first as cover
- Video prompts capture a frame as cover automatically, or you can upload one manually
- Leaving midway through publishing or editing reminds you of unsaved content
- Added the music prompt section with six categories: Chinese style, pop, rap, rock, electronic and instrumental

### 2026-08-13

- Launched the prompt market with image and video sections
- Prompts support search, multiple sorts, publishing, editing, likes, favorites, comments, buying and tipping
- Paid prompts can be viewed only after buying, with one-click copy
- Prompts support custom tags, and you can add or search by popular tags quickly
- Purchases and tips are recorded in wallet transactions, and the profile center now has My Prompts and Favorites

### 2026-08-11

- Withdrawal review, dispute arbitration, version management, announcements and ads all moved to the cloud admin panel
- The plugin no longer keeps admin entries; admins go straight to the cloud panel
- Fixed a possible security risk when clicking to zoom evidence images
- Improved "Forgot account?" recovery: find the account by email code and jump straight to setting a new password

### 2026-08-06

- Fixed a large blank area at the bottom after resizing the sidebar height

### 2026-07-26

- Fixed the avatar chosen at sign-up not showing
- A failed avatar setup now shows a clear reminder without affecting sign-up and login

### 2026-06-17

- Added support for other ComfyUI plugins to connect and share login and balance with RanKing
- First connected plugin: NodeCraft AI — ComfyUI AI coding assistant

### 2026-06-12

- Fixed duplicate payment reminders after a successful top-up
- Fixed repeated submissions from clicking a slow withdrawal button
- Fixed the page balance not updating promptly after a successful tip
- Fixed the top-up dialog showing an outdated balance when opened
- Fixed overly large profile backgrounds causing cache errors

### 2026-06-11

- Fixed maliciously crafted archives writing files to wrong locations during plugin install
- Fixed abnormal characters in install addresses causing unexpected behavior
- Fixed verification codes being reused across different actions
- Fixed occasional wrong counts under rapid likes and favorites
- Fixed memory usage possibly growing over long runs
- Fixed admin permission changes taking a long time to apply
- Fixed repeated requests on every open while the cloud is temporarily unreachable
- Fixed occasional errors when dragging the video progress bar
- Fixed sending a DM to a deleted account without any hint
- Updated technical docs with infrastructure troubleshooting notes

### 2026-06-10

- Strengthened top-up confirmation to prevent malicious actions from messing up funds
- Fixed the same top-up possibly crediting twice in extreme cases
- Fixed top-up and frozen amounts not rejecting invalid values
- Fixed task details possibly leaking other applicants' info
- Added a login check before publishing resources
- Fixed errors possibly leaking internal information
- Fixed task status records possibly getting out of sync after a refund
- Fixed creator card banner image addresses possibly breaking styles
- Fixed the UI freezing when a resource check request does not respond
- Fixed the old balance briefly showing after a successful top-up
- Fixed a dialog close error possibly freezing the page overlay
- Fixed special characters in notifications possibly breaking display
- Fixed wrong cover image flag checks when editing posts
- Completed Chinese/English translations for several UI texts
- Updated technical docs with lessons from this round of investigation

### 2026-06-09

- All users can see the ad banner without signing in
- Added a top ad banner with background loading, local saving and detail viewing
- Fixed admin ad config saves not taking effect on the page
- Fixed a cached disabled ad state delaying enabling by one hour
- Fixed an uncaught error in the ad cache fallback logic
- Added active fetching of the latest ad config

### 2026-05-25

- Fixed purchased users being blocked by an insufficient-balance dialog when reinstalling
- Purchased users no longer get a payment confirmation dialog on install; it starts directly
- The detail page shows the purchased state correctly instead of "Get now"
- Switching accounts clears the old account's install records to avoid mixed-up state

### 2026-05-22

- Fixed the region dropdown in personal settings not switching
- Fixed wrong filter checks for follower and favorite lists in privacy settings
- The data refresh interval is now a slider with drag adjustment and precise input
- The whole site now uses the user's refresh interval instead of a fixed 30 minutes
- Public beta released with many improvements: security fixes, unified dialog interaction, cleaner config management...

### 2026-05-21

- The "About" page is fully bilingual
- The clear-messages button uses plain text to avoid translation interference
- Unified the back button position in the admin panel
- Fixed the back button failing to render on task details
- Fixed the missing translation of the back button on dispute details

### 2026-05-20

- Wallet money actions now verify the user's identity consistently
- A successful purchase automatically creates a sales income record for the seller
- Top-up capped at 10000 and withdrawal at 5000, with stronger amount checks
- The top-up button prevents double clicks
- Transaction records distinguish 14 types
- Completed bilingual text for top-up, withdrawal, sales and more

### 2026-05-19

- Added 5 retries for deleting temp files in private repository installs
- Keeps the connection alive during archive downloads to reduce accidental drops
- Temp files are cleaned in the background, reducing waiting
- Prompts promptly when a download connection is unresponsive for over 30 seconds
- Ends waiting promptly after a download result arrives, avoiding hangs
- Prompts immediately when a downloaded file has the wrong format
- Added error capture and troubleshooting hints for corrupted archives

### 2026-05-18

- Private repository installs no longer pop up an extra credential window
- The private repository checkbox auto-checks in edit mode
- Installs try other available download methods when the cloud is unreachable
- Fixed service errors when GitHub returns abnormal results
- Fixed wrong login info format when preparing download files in advance
- Fixed errors when signed-out users browse content
- Added manual updating of prepared archives

### 2026-05-09

- Prepares GitHub archives on a schedule in advance, reducing download waiting during install
- Prepares download files right after first publish without waiting for the scheduled update
- Plugin updates automatically invalidate old cache and refresh
- Fixed incorrect page display when a price takes effect later
- Large file downloads retry automatically up to 3 times
- Improved log hints for temp file cleanup

### 2026-05-08

- Improved permission hints when regular users access admin features
- Added a leave confirmation on publish pages to prevent accidental clearing
- Fixed abnormal display of private repository keys in edit mode
- Added permission checks and size limits for video downloads
- Reduced memory use while streaming video during download
- Fixed image display after background refreshes
- Improved cleanup after wait timeouts and cancelled paging, reducing stalls
- Improved checks on search length and rating values
- Consolidated duplicate handling, improving error detection and maintenance

### 2026-04-26

- Fixed the discussion video player not showing
- Fixed cloud-uploaded videos being processed as images
- Fixed wrong video playback addresses
- No more repeated content reads after a login expires
- Fixed service errors when a video connection drops
- Fixed paging getting stuck after a network failure
- Fixed content from other rankings mixing in after switching
- Fixed missed view counts after the network returns
- Protected likes and favorites against duplicate submits
- Network errors now distinguish timeouts, connection failures and service errors
- Friendly hints when creator search fails
- A manual load button appears when paging fails
- Fixed video addresses being altered wrongly in offline mode

### 2026-04-25

- Login state syncs across browser tabs
- Sign-out now clears all user cache properly
- Fixed paging not resetting after switching creator sort
- Card load animations extended from 10 to 12
- Improved the cache stats title display
- Redesigned the "About" page into sectioned cards
- Search supports single-character matching
- Videos can play while downloading
- Video upload size limit raised to 100MB

### 2026-04-23

- Added local video saving with segmented loading
- Added a standalone video player with fullscreen and shortcuts
- Added a login check for video uploads
- Avoids downloading the same video repeatedly when several people watch at once
- Fixed the embedded player not pausing during fullscreen playback
- Fixed video post covers not showing
- Fixed wrong navigation and duplicate display after switching language
- Stops old video actions promptly when leaving a post
- Added video publishing to discussion

### 2026-04-22

- Fixed image drag sorting in the publish UI
- Completed bilingual text for the originality mark and refunds in publish UIs
- Fixed the cover not updating after dragging
- Fixed dragging images accidentally loading the workspace

### 2026-04-21

- Added a five-star rating system with an easter-egg sixth star
- Added a "highest rated" sort option
- Replaced favorite icons with a bookmark symbol
- Creator search supports single characters and uses existing content offline
- Creator profiles can be saved locally for offline viewing

### 2026-04-14

- Added a favorites list to profiles
- Added a sales stats module
- Fixed wrong insufficient-balance reports when tipping
- Fixed untranslated refund notifications

### 2026-04-13

- Added separate task income stats
- Fixed a financial safety issue in refund logic
- Added check records for withdrawal fees

### 2026-04-10

- Added a follower detail list to profiles
- Improved how the following list displays
- Fixed abnormal withdrawal amount display

### 2026-04-09

- Transaction records show more related info
- Unread message counts update automatically on a timer
- Transaction types display in both languages
- Fixed avatar processing errors at sign-up
- Limited deep reply nesting to prevent slow comment rendering
- Fixed archives possibly writing files outside the install folder

### 2026-04-08

- Added plugin version update reminders
- Added fetching a single resource's details
- Improved reading and updating existing content in the dispute center

### 2026-04-07

- Fixed withdrawal codes interfering with each other
- Improved page updates during background refresh, reducing flicker
- Improved handling when viewing someone else's profile fails
- Strengthened avatar info checks to prevent malicious changes

### 2026-04-06

- Added a daily scheduled reset to the view count system
- Improved view count updates to reduce stale numbers
- Unified protection against double clicks

### 2026-04-05

- Added tip stats to transaction records
- Added the total tips leaderboard to creator details
- Unified the tipping level rules explanation

### 2026-04-04

- Added database connection configuration docs

### 2026-04-03

- Improved download count mechanism docs

### 2026-04-02

- Added download count technical docs

### 2026-04-01

- Full bilingual support for creator pages
- Fixed data not refreshing after an edit save
- Fixed abnormal echo of cloud-drive resources when editing
- Hardened app download safety handling

### 2026-03-31

- Improved sorting, filtering and searching across rankings
- Each ranking supports sort options suited to its content
- Existing data sorts locally first, reducing waiting
- Unified search behavior across pages

### 2026-03-30

- Cloud data supports batch saving and syncing
- Added buyer's remorse refunds
- Strengthened password storage protection
- Upgraded verification code security
- Strengthened login token protection

---

## 📄 License

This project is open source under the [MIT License](LICENSE).

---

## 🤝 Contributing

Issues and Pull Requests are welcome!

- Bug reports: describe the reproduction steps in detail
- Feature ideas: explain the use case and expected result
- Code contributions: follow the existing code style

---

## 📞 Contact

Questions or suggestions? Reach us here:

- GitHub Issues: [open an issue](https://github.com/a63976659/ComfyUI-Ranking/issues)
- Community DM: after registering you can message the admin directly

**Let's build a better ComfyUI ecosystem together!** 🚀
