/* Nastavenie prepojenia s Diskom Google.
   clientId je verejný údaj (nie heslo) z Google Cloud → OAuth klient typu „Webová aplikácia“.
   Kým je prázdny, karta „Disk Google“ v Profile sa nezobrazí. */
window.DPB_GOOGLE = {
  clientId: "824596934443-oevi0g4a7ne4tds2e9ckpvgn1lfs6gro.apps.googleusercontent.com",
  nazovSuboru: "D_VYPR_POL.csv",
  // ID priečinka na Disku, v ktorom sú všetky súbory appky (D_VYPR_POL.csv, PRAVA.csv, SKUPINY.csv, SPRAVY.csv, OSOBY.csv a priečinky druhej práce).
  // Nájdeš ho v adrese priečinka v prehliadači: drive.google.com/drive/folders/<TOTO_JE_ID>. Kým je prázdne, hľadá sa v celom Disku (ako doteraz).
  priecinokId: "1PqCt53x0ufqrgfJ8xQFCxq6EfCAEVsff",
};
