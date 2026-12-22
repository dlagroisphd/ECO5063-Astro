// Bibliothèque native Draw.io, sans plugin ni injection dans l'iframe.
// XML des formes : mxGraphModel, encodé URI puis deflate-raw/base64 (format mxlibrary).
// Une boîte éditable (180 × 50), deux véritables connecteurs à extrémités libres.
const CONCEPTS = [{"xml": "jZHLbsMgEEW/hr0Nea1L26yyyhfQeBJQxx4LT2KnX18Mk0cXkYqExJzLHc1DGdtO2+h6v6MGUJkPZWwk4vJqJwuISlehUeZdaV2lq/TnC7XOatW7CB3/x6CL4eLwDIVY6g7Qc+EDX1F4pHPXwGyrlXkbfWDY9+4wq2MqPzHPLYp8pI734WcW6+UcB0RLSDHnMsd8Eh840jc8KavFerH5kgxPvF5rbUziUi9EhullzxlJw1ugFjhe05cxNOzlx6bMpfIQTl5sS2FuKPHpbn1MMD1kiLfwsays/dnlLw==", "w": 180, "h": 50, "title": "Concept", "tags": "concept boite rectangle"}];
const ARROWS = [{"xml": "jVLBbsMgDP0a7gSk3bd07WnSpB52psVLUElcGadN9vVzQ5qmm6oNCcnv2e+BDcqWTb8hd6zf0ENU9lXZkhA5R01fQozK6OCVXSljtGxl1g+yxZjVR0fQ8n8EJgtOLnaQmUwkHuJEQOufifAsaBdxf1D2Rah1EB+7KgTV3FxDwq71cPHWghITHqDEiDRa2adxzZmP4LmWjBHmE1vehq/LmYUV7F2qZ6N8J/AVPGxzpKYeN4ANMA1SQhAdh9O9zqUMq7lulr5jEEej++Xw9DDJzb0+YUd7mCTLIf9wKf7wYUcV8C8fCRa93KjxCa/w9lVy+fInfQM=", "w": 120, "h": 24, "title": "Flèche pleine", "tags": "fleche lien mecanisme"}, {"xml": "jVLBbsMgDP0a7gSk3bd07WnSpB52ZsVLUElcOU6X7OvnQJqmm6oNCcnv2e+BDcqWzbAjd6pf0ENU9lnZkhA5R81QQozK6OCV3ShjtGxltneyRcrqkyNo+T8CkwVnF3vITCY6HuNMQOsfifBT0HvEw1HZJ6G2QXzsphBUc3MJCfvWw+StBXVMeIQSI1Kysg9pLZm34LmWjBHmA1veh6/pzMIK9q6rk9Fkm+8EvoK7bSZq7nEH2ADTKCUE0XE43+pcl2G11C3SVwziaPSwHp4eZ7m51XfY0wFmyXrIP1yKP3zYUQX8y0eCVS9XKj3hBV6/Si5f/6Rv", "w": 120, "h": 24, "title": "Flèche pointillée", "tags": "fleche lien hypothese conditionnel"}];
const r = text => ({main:text,fr:text});
const LIBRARIES='eco5063-construction;general';

export function conceptPaletteConfig() {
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
     {title:r('Ajouter concept'),expand:true,data:CONCEPTS.map(item=>({...item}))},
     {title:r('Ajouter flèche'),expand:true,data:ARROWS.map(item=>({...item}))}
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
