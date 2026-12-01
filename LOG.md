Day 1
Built: setup, repo, hello page deployed, 6 test invoices with an answer key, one user interview.
Broke: Git sign-in (old credential helper); fixed.
Learned: users already pay for tools; manual entry is the pain; they want product-wise totals.
Tomorrow: Day 2, the upload page.


Day 2
Built: upload page with file checks and image/PDF preview, deployed.
Broke: Nothing broke
Learned: reviewing the agent's plan before it writes code keeps changes small; WhatsApp shrinks photos to under 100 KB while camera photos can be several MB.
Tomorrow (Day 3): shrink big photos, then send the first bill to Gemini.


Day 3

Built: Upload a bill, the browser shrinks it, a server route sends it to Gemini, and the extracted details show on the page. Works locally, live on Vercel, and on my phone. inv01 and inv05 matched expected.csv on all five fields (only the date format differs).

Broke:Extract kept failing with 503/504 errors from Google's side. Switching to `gemini-3.5-flash-lite` fixed it (3.7 s). The handwritten bill (inv06) misread a grouped labour amount.

Learned: Error codes show where to look (503/504 = Google, 400/403/404 = my key or model name), and testing the same file in the Playground showed the problem wasn't in my code.

Day 4 decisions:date format, definition of "rate", how to handle grouped amounts. inv02-inv04 not tested yet.


Day 4 

Built: structured JSON output per item, with unit price and discount separate, shipping in its own field, YYYY-MM-DD dates, and a notes field.
Broke: the app returned a discount of 18 on inv04 (the bill prints 8). The model read net correctly in the same answer. Prompt changes and unchanged image sending didn't fix it, and a code check using net_amount did. On inv06, the quantity 4 on a handwritten labour row stays unflagged.
Learned: the model can contradict itself inside one answer, so numbers that must add up should be checked in code.
Day 7 ideas: check the total against the line amounts, a review notice for handwritten bills, and shorter CHECKED notes.


