# SmartMMA.cz

Webová aplikace pro MMA, box, kickbox a BJJ gymy (CZ/SK).

- `index.html` + `app.js` – skutečná aplikace (úvodní volba role, registrace, přihlášení, trenér a zápasník)
- `demo.html` – demo pro trenéry s ukázkovými daty (ukládá se jen v prohlížeči)
- `anim.css` – animace a moderní vzhled
- `logo.svg` – logo SmartMMA.cz
- `promo.js` – animace s rukavicí a nabídkou pro trenéry
- `config.js` – adresa Supabase, veřejný klíč a kontaktní e-mail
- Databáze: Supabase projekt `combat-gym` (tabulky a pravidla soukromí jsou v jeho migracích)

Statický web bez buildu, stačí nahrát na libovolný hosting (Vercel, Netlify, Cloudflare Pages).

## Odemčení trenéra

Trenér se zaregistruje přes demo („Mám odemčený přístup“). Po domluvě a zaplacení se mu přístup odemkne v Supabase SQL editoru:

```sql
update public.profiles set coach_approved = true where email = 'trener@example.com';
```
