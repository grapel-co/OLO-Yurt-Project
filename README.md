# OLO — אתר היורט

## מקור העבודה היחיד לאתר
`C:\Users\PC\Desktop\OLO_Yurt_Site`

- `public/index.html`: דף הבית העדכני — מציאות, יום/לילה, השוואה ורפרנסים.
- `public/OLO_Studio.html`: סטודיו ההדמיות המקורי; נשמר לתאימות לקישור הקיים.
- `public/Lab/index.html`: גרסה קלה של הסטודיו עם מדיה חיצונית.
- `public/assets/`: תמונות האתר, בשמות יציבים באנגלית.
- `vercel.json`: מפרסם רק את public; אין רשימת builds ידנית.
- `scripts/check_release.py`: בדיקת קבצים וקישורים לפני העלאה.

## פריסה
המאגר: https://github.com/grapel-co/OLO-Yurt-Project
Vercel מחובר לענף main. Push אליו מפעיל פריסה; יש לאמת את האתר לאחריה.
קישור קבוע לדף הבית: https://oloverceldeploy.vercel.app/
קישור לסטודיו: https://oloverceldeploy.vercel.app/OLO_Studio
בדיקה מקומית: `python scripts/check_release.py`, ואז `python -m http.server --directory public`.
אין להעלות ZIP או לשכפל תיקיות עבודה. חבילות ישנות הועברו ל־Desktop/OLO_Archive.

## מקורות הפקה — לא למחוק
`C:\Users\PC\Documents\ChatGPT\מצגת תורמים webgl olo +הדמייה`
כוללת Blender, סקריפטים, רינדורים ו־refer_pic. אינה כפילות של האתר.

## מה עדיין חסר
הפריטים מוצגים כרפרנסים בלבד; טרם שולבו במודל. שיפור הריאליזם של המודל לא הושלם.
תמונת המקרן מקורה ב־Gemini והיא מסומנת כהשראת AI, לא צילום שטח.
