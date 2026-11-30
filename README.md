# GreenGo Drive

A three-section car rental site. Run `python3 -m http.server 8000` from the repository root and open the served site in a browser.

The fleet in `config.js` pairs each vehicle with a photo in `assets/cars/`. The inventory's `suggestedPriceUSD` is the suggested vehicle value. Rental rates and availability are handled by enquiry. Use the gallery buttons, arrow keys, or a horizontal swipe to browse.

Set `whatsappNumber` to the business's international number using digits only. The callback form validates the customer's details and opens a prefilled WhatsApp message for the customer to send. The direct chat button opens a shorter enquiry. There is no message storage or booking backend.
