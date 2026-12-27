# Spenn Teater i Google Play

Her ligger alt butikken spør om: tekster på norsk og engelsk, ikon, toppbilde, åtte bilder på hvert
språk og [personvernerklæringen](privacy.md). Mappene er lagt opp slik
[Fastlane](https://docs.fastlane.tools/actions/supply/) vil ha dem, så de kan også lastes opp av et
verktøy senere.

Kravene under er lest på Googles sider 24. desember 2026. Google endrer dem av og til, så stol på
det Play Console sier hvis det er forskjell.

| Fil | Felt i Play Console |
|---|---|
| `no-NO/title.txt` | Appnavn (høyst 30 tegn) |
| `no-NO/short_description.txt` | Kort beskrivelse (høyst 80) |
| `no-NO/full_description.txt` | Fullstendig beskrivelse (høyst 4000) |
| `no-NO/changelogs/default.txt` | Versjonsmerknader (høyst 500) |
| `no-NO/images/icon.png` | Appikon, 512 × 512 |
| `no-NO/images/featureGraphic.jpg` | Funksjonsgrafikk, 1024 × 500 |
| `no-NO/images/phoneScreenshots/` | Skjermbilder for telefon, 1080 × 1920, i denne rekkefølgen |
| `en-GB/…` | Det samme på engelsk |

`npm run test:rules` passer på lengdene, størrelsene og at begge språkene har alt.
`node art/shop.mjs` tar bildene på nytt i selve spillet, og `node art/icon.mjs` lager ikonet.

Alt sammen ligger også som én fil ved siden av appen:
[spenn-teater-butikk.zip](https://github.com/kkas18/Spenn/releases/download/spenn-teater/spenn-teater-butikk.zip).

## Dette må du gjøre selv

1. **Lag en utviklerkonto** på [play.google.com/console](https://play.google.com/console/signup). Den koster 25 dollar én
   gang, og du må bekrefte hvem du er.
2. **Opprett appen:** engelsk (Storbritannia) som standardspråk, navn «Spenn Theatre: Food Fight», type
   spill, gratis. Legg så til norsk som oversettelse, med det norske navnet. Da får alle andre land den
   engelske siden.
3. **Last opp pakken** [spenn-teater.aab](https://github.com/kkas18/Spenn/releases/download/spenn-teater/spenn-teater.aab)
   til en *lukket test*. Hvert bygg har et høyere versjonsnummer enn det forrige, og det krever Google.
4. **Finn minst 12 testere.** Kontoer for privatpersoner laget etter 13. november 2023 må ha
   [minst 12 testere som er med i 14 dager uten avbrudd](https://support.google.com/googleplay/android-developer/answer/14151465?hl=no)
   før spillet kan slippes for alle. Etterpå søker du om det i Play Console.
5. **Fyll ut skjemaene** under «Appinnhold» (svarene står under), legg inn tekstene og bildene, og send
   inn.

### Nøkkelen appen signeres med

Google signerer appen som kommer fra butikken. Den vi laster opp med, er bare opplastingsnøkkelen. Du
velger én av to:

- **La Google lage nøkkelen** (enklest). De som har appen fra GitHub, må slette den før de henter den
  fra butikken, og da begynner de på nytt.
- **Last opp vår egen nøkkel** når du oppretter appen, slik
  [Google beskriver](https://support.google.com/googleplay/android-developer/answer/9842756?hl=no). Da kan butikkens
  utgave legge seg over den fra GitHub, og fremgangen følger med. Valget må tas før den første utgaven
  slippes, og du må ha nøkkelfilen for hånden. Send den aldri til noen andre.

## Svar på skjemaene

Svarene bygger på hva appen gjør i dag. Les spørsmålene selv også: Det er du som svarer for dem.

| Skjema | Svar |
|---|---|
| Personvern | `https://github.com/kkas18/Spenn/blob/main/teater/store/privacy.md` (virker når dette er slått sammen til `main`) |
| Annonser | Nei |
| Tilgang til appen | Alt er åpent, uten innlogging |
| Datasikkerhet | Samler ikke inn og deler ikke data. [Skjemaet må fylles ut likevel](https://support.google.com/googleplay/android-developer/answer/10787469?hl=no). Lyden fra mikrofonen teller ikke som innsamlet, for den behandles bare på telefonen og sendes aldri |
| Mikrofonen (hvis du blir spurt om hva den er til) | Spilleren kan ta opp en latter, et au eller et rap som et monster bruker i spillet. Det er frivillig, spillet forklarer det før telefonen spør, og mikrofonen er bare på under opptaket |
| Annonse-ID | Brukes ikke |
| Målgruppe | 6–8, 9–12, 13–15, 16–17 og 18+. Da gjelder [reglene for familier](https://support.google.com/googleplay/android-developer/answer/9893335?hl=no). Spillet har verken reklame, kjøp, konto, prat eller lenker ut, og opptakene kan ikke deles med noen |
| Aldersgrense (IARC) | Kategori: spill. Vold: ja, tegnefilmaktig og komisk, mot fantasifigurer, uten blod og uten at noen dør (det røde er tomat). Grovt språk, sex, rusmidler, gambling og skrekk: nei (noen akter er mørke, men ikke skumle). Humor: en konge som raper. Ingen kontakt mellom spillere, ingen kjøp, ingen deling av posisjon |
| Nyheter, helse, økonomi, myndigheter | Nei |

Aldersgrensen regnes ut av svarene. [PEGI](https://pegi.info/page/how-we-rate-games) godtar komisk tegnefilmvold
fra 3 år, men litt mer kan gi 7. Hva det blir, vet vi først når skjemaet er sendt.

## Dele appen uten butikken

Google innfører [utviklerbekreftelse](https://developer.android.com/developer-verification): apper må etter hvert komme fra en
utvikler Google vet hvem er, også når de lastes ned fra et annet sted enn butikken. Det
begynte i Brasil, Indonesia, Singapore og Thailand 30. september 2026, og resten av verden følger
fra 2027.

- Spillet kan fortsatt lastes ned og installeres fra GitHub i Norge i dag.
- Har du en vanlig utviklerkonto (punkt 1 over), er du bekreftet. Da registrerer du appen der.
- Skal spillet bare til familie og venner, finnes en
  [gratis konto for inntil 50 enheter](https://developer.android.com/developer-verification/guides/limited-distribution), uten
  legitimasjon.
