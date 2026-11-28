Project: Invoice Extractor (web app, installable as PWA)
Who: small business owners and accounts teams
Problem: typing bill details by hand

What it does:
- user logs in
- uploads a bill (photo or PDF), pastes text, or types manually
- extracts vendor, invoice no., date, line items, total,
  seller GSTIN, tax amount
- flags uncertain fields for review; user can edit
- invoice history
- CSV export, one row per line item

Rules:
- date = invoice date, not order date
- count product lines only, not shipping
- vendor = business name printed on the bill (empty if none)
- total = full bill amount

Test sets: printed bills (scored), handwritten bills (reported separately)

Done when:
- 90%+ of fields correct on printed test bills
- deployed at a public link
- at least 1 real person has tried it

Later: match items to a product list, import format for billing apps,
product-wise summary page, handwritten Marathi support
Not building: billing, inventory, reminders, GST reports