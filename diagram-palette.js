// Bibliothèque native Draw.io, sans plugin ni injection dans l'iframe.
// XML des formes : mxGraphModel, encodé URI puis deflate-raw/base64 (format mxlibrary).
// Une boîte éditable (180 × 50), deux véritables connecteurs à extrémités libres.
const CONCEPTS = [{"xml": "jZHLbsMgEEW/hr0Nea1L26yyyhfQeBJQxx4LT2KnX18Mk0cXkYqExJzLHc1DGdtO2+h6v6MGUJkPZWwk4vJqJwuISlehUeZdaV2lq/TnC7XOatW7CB3/x6CL4eLwDIVY6g7Qc+EDX1F4pHPXwGyrlXkbfWDY9+4wq2MqPzHPLYp8pI734WcW6+UcB0RLSDHnMsd8Eh840jc8KavFerH5kgxPvF5rbUziUi9EhullzxlJw1ugFjhe05cxNOzlx6bMpfIQTl5sS2FuKPHpbn1MMD1kiLfwsays/dnlLw==", "w": 180, "h": 50, "title": "Concept", "tags": "concept boite rectangle"}];
const ARROWS = [{"xml": "jVLBbsMgDP0a7gSk3bd07WnSpB52psVLUElcGadN9vVzQ5qmm6oNCcnv2e+BDcqWTb8hd6zf0ENU9lXZkhA5R01fQozK6OCVXSljtGxl1g+yxZjVR0fQ8n8EJgtOLnaQmUwkHuJEQOufifAsaBdxf1D2Rah1EB+7KgTV3FxDwq71cPHWghITHqDEiDRa2adxzZmP4LmWjBHmE1vehq/LmYUV7F2qZ6N8J/AVPGxzpKYeN4ANMA1SQhAdh9O9zqUMq7lulr5jEEej++Xw9DDJzb0+YUd7mCTLIf9wKf7wYUcV8C8fCRa93KjxCa/w9lVy+fInfQM=", "w": 120, "h": 24, "title": "Flèche pleine", "tags": "fleche lien mecanisme"}, {"xml": "jVLBbsMgDP0a7gSk3bd07WnSpB52ZsVLUElcOU6X7OvnQJqmm6oNCcnv2e+BDcqWzbAjd6pf0ENU9lnZkhA5R81QQozK6OCV3ShjtGxltneyRcrqkyNo+T8CkwVnF3vITCY6HuNMQOsfifBT0HvEw1HZJ6G2QXzsphBUc3MJCfvWw+StBXVMeIQSI1Kysg9pLZm34LmWjBHmA1veh6/pzMIK9q6rk9Fkm+8EvoK7bSZq7nEH2ADTKCUE0XE43+pcl2G11C3SVwziaPSwHp4eZ7m51XfY0wFmyXrIP1yKP3zYUQX8y0eCVS9XKj3hBV6/Si5f/6Rv", "w": 120, "h": 24, "title": "Flèche pointillée", "tags": "fleche lien hypothese conditionnel"}];
// Objets natifs annotés via métadonnée et style, indépendamment de leur couleur.
const ANNOTATIONS = [{"xml": "dVJNbwIhEP013BFS61Wx9eTJJj0jO92lZZnNOK3aX19YWK2JHkiY99588AahTX/akB26LTYQhH4R2hAil1t/MhCCUNI3Qq+FUjIdoV4fsLORlYMliHwnAfef4PhfgioJwe5z77WYAHD4JOd6GSOyZY+xkA6JxgJZw4iB/VAYg9HBkEsLo8UydZVZ7FugrL4d98DnACWP8Ds2kKeZCb2y5Hb+N1OLFHXch0ocO8+wG6zL3DHZlbAPH4LBgJSgiDExqwMTfsG7b7hLoE6Iw8jWR8gimeKGcHiz1AJXIAliepLdjxPJS5GpslDazNVC5YHuuTJZolfFlR8ghtPDdVTotuu0purSBrAHpnPSHetT8qpkWaXswLddLfdcMXsocXtJvS49XarzU1i/wRRev9sovfmNfw==", "w": 200, "h": 70, "title": "Concept à corriger", "tags": "annotation tuteur concept à corriger"}, {"xml": "dVLBbsIwDP2a3EOjwXakhXHaiUk7h9SQbGlcud6Aff2SJoUhwaGS/Z6f6zxbqKY7bUj39g1b8EKthWoIkXPUnRrwXlTStUKtRFXJ+Inq9QE7G1nZa4LAdwS4+wTD/wRVFni9S/9eiQkAg09yrpYhIGt2GDJpvCa3P+caRvTs+sw0GAz0qbVolFjKNAWN4YtxA1CS3M488NlDFhN+hxbSSDOhak1m634T9Rwzy50vxNE6hm2vTeKO0bOI7Z33DXqkCAUMkakHJvyCD9eyjaCKiMHA2gVIRTLmLWH/rukAXIBYEKIxejdOJC9Nps6iUuv5Yp3eULd6sJdZ7/k0maTq7NMPEMPp4YIKdDvCtLhi2QawA6ZovDyWd6XlybxcacEdbGm3KJgecn64SK9nEIOyhikthzGl1wMcS2/u8w8=", "w": 200, "h": 70, "title": "Concept à préciser", "tags": "annotation tuteur concept à préciser"}, {"xml": "dVPbbsIwDP2avKI0GQgeKQOeJk1jPxBar82W1l3qDtjXz2nCgIk9VLKPfRxfToVeNcetN139hCU4oddCrzwiRas5rsA5oaQthX4USkn+hNr8E83GqOyMh5buEHD/DgVdEVQkOLMPbwfkBRrjPwcQayXmUixnMQMKnMqZXrYtkiGLbcxmD2ICITqy3Z8iSpZDCA4Egw+Jt333dHIQKX1tumAWxjkcuPm8A28bIPAX9PkC5YfaEuw6UwTWgTfIWE1NGCNj8806t0KHfiyvN5uNznkLeU8eP+Aqkk/nuZ4HBrZ0heuFWmYq4Tv7HZ7JHtg3zlZh/IJ3PHbyBZ4sd7hMgcaWZRgr77k721YMhfp9rCEn2SxMh71Ne5QTNWWk4HeMbcd5Jfulx+7V+AooAZzQ8vnMftxZQO5dZTyJzuNVQmtw/FccCbotfBZNOtUWkFfuT5x3sCXVSTgyCkvWYKs6lVtMI2b66Fe/1IsE2UjnP7tJlGf3Iv4x9ebf+AE=", "w": 200, "h": 95, "title": "Remarque du tuteur", "tags": "annotation tuteur remarque du tuteur"}, {"xml": "hVJNb8IwDP01uaeJhrhCGVyYNGmHnUPj0UAaI9dssF+/pGmhbKAdIvk9+/kjttBlc1qROdQvaMEL/Sx0SYicreZUgvdCSWeFXgilZHxCLR94i84rD4Yg8B0BbnZQ8UigssCbTaq9EAMBFT7JiZ6FgGzYYchO78I+BzCiZ3fI9NpBiJwotZjFetLs8MhAKfK2z5bPHrIGgp0R4VdEG4/VXuh5pJbOpz6KiGpuBpPwGCyklmVELRPuoUSP1KXS5URN1fTieXeW6+jRkfnAwPciE//mvlMvRYqzpq27AqncveG7yfW8/x27hYcfXozGXgE2wHSOIQQ+5vq81Zk2w+0l7iJ9RRfSpk7jNcpzL1e3+haPVEEvGd/HryzFP3nY0Bb4T55ojGa5Ut1WB9jf1gCvN5zV4xP/AQ==", "w": 120, "h": 24, "title": "Lien à ajouter", "tags": "annotation tuteur lien à ajouter"}];
const r = text => ({main:text,fr:text});
const LIBRARIES='eco5063-construction;general';

export function conceptPaletteConfig(tutor=false) {
 return {
  // Même configuration pour le tuteur, les capitaines et la lecture seule.
  // Ne pas réutiliser les préférences mémorisées par un autre éditeur.
  settingsName:'eco5063-astro',
  override:true,
  defaultLibraries:LIBRARIES,
  // Les autres formes restent accessibles à la demande, via « Plus de formes ».
  enabledLibraries:['general','basic','arrows2'],
  sidebarWidth:232,
  thumbWidth:32,
  thumbHeight:32,
  sidebarTitles:false,
  libraries:[{
   title:r('ECO5063'),
   entries:[{
    id:'eco5063-construction',
    title:r('Construction de la carte'),
    desc:r('Glisser-déposer des concepts et des relations.'),
    libs:[
     ...(tutor==='annotations'?[]:[{title:r('Ajouter concept'),expand:true,data:CONCEPTS.map(item=>({...item}))},
     {title:r('Ajouter flèche'),expand:true,data:ARROWS.map(item=>({...item}))}]),
     ...(tutor?[{title:r('Annoter la carte'),expand:true,data:ANNOTATIONS.map(item=>({...item}))}]:[])
    ]
   }]
  }]
 };
}

export function editorUrl(origin, withPalette=true, readOnly=false) {
 const url=new URL('/',origin);
 url.search=new URLSearchParams({
  embed:'1',proto:'json',spin:'1',libraries:'1',lang:'fr',ui:'kennedy',
  saveAndExit:'0',noExitBtn:'1',
  ...(readOnly?{noSaveBtn:'1'}:{}),
  ...(withPalette?{configure:'1'}:{libs:'general'})
 }).toString();
 return url.href;
}
