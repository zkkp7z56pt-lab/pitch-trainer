import type {LanguageCode} from '@/lib/locales';
import type {MissionId} from '@/lib/reward-model';

type MedalId='first-step'|'rising-star'|'music-hero'|'all-rounder';
type MissionText={title:string;steps:string[];unit:string};
type Copy={
  eyebrow:string;title:string;intro:string;
  level:string;xp:string;toNext:(n:number)=>string;levelProgress:string;
  allComplete:string;
  missionsDone:(d:number,t:number)=>string;
  missionsHeading:string;missionsNote:string;
  howTo:string;done:string;todo:string;progressLabel:(title:string,v:number,t:number)=>string;
  open:{pitch:string;composer:string;echo:string;rhythm:string};
  openLabel:(title:string)=>string;
  medalsHeading:string;medalsNote:string;unlocked:string;locked:string;
  requirement:(n:number)=>string;medalLabel:(name:string,state:string,req:string)=>string;
  saveTitle:string;saveOn:string;saveOff:string;
  missions:Record<MissionId,MissionText>;
  medals:Record<MedalId,string>;
};

const en:Copy={
  eyebrow:'Mini missions',title:'Small steps, big sounds',
  intro:'Each mission is a short practice task. Just play as usual: missions finish by themselves when you do them. Take your time, there is no clock.',
  level:'Level',xp:'XP',toNext:n=>`${n} XP to the next level`,levelProgress:'Progress to the next level',
  allComplete:'You did it! All missions complete.',
  missionsDone:(d,t)=>`${d} of ${t} mission types completed at least once`,
  missionsHeading:'Your missions',missionsNote:'Every completed level unlocks a harder goal and a bigger XP reward.',
  howTo:'How to do it',done:'Done',todo:'Not yet',progressLabel:(t,v,n)=>`${t}: ${v} of ${n}`,
  open:{pitch:'Open Pitch Trainer',composer:'Open Composer',echo:'Open Echo',rhythm:'Open Rhythm Rocket'},
  openLabel:t=>`Start mission: ${t}`,
  medalsHeading:'Medals',medalsNote:'Finish missions to unlock medals.',unlocked:'Unlocked',locked:'Locked',
  requirement:n=>n===1?'Finish 1 mission':`Finish ${n} missions`,medalLabel:(m,s,r)=>`${m} medal, ${s}. ${r}.`,
  saveTitle:'Where is my progress saved?',
  saveOn:'Your XP and medals are saved only on this device, in this browser. Another device or browser starts fresh.',
  saveOff:'Saving is not available right now. Your progress will be lost when you close or reload the page. Private browsing can cause this.',
  missions:{
    'first-sound':{title:'First sound',unit:'seconds',steps:['Open Pitch Trainer and press the microphone button.','Play any note on your instrument.','Keep playing until you have played for 5 seconds in total.']},
    'steady-tone':{title:'Steady note',unit:'seconds',steps:['Choose a target note in Pitch Trainer.','Play that note and hold it nice and still.','Stay in tune for 3 seconds without stopping.']},
    'three-notes':{title:'Three notes',unit:'notes',steps:['In Pitch Trainer, pick a note you can play.','Play it in tune for 1 second.','Do the same with two other notes, like do, re and mi.']},
    'first-melody':{title:'First melody',unit:'notes',steps:['Open Composer.','Put at least 4 note blocks in your melody.','Press play and listen until the end.']},
    'two-bars':{title:'Two bars',unit:'bars',steps:['Open Composer.','Write notes in at least 2 bars.','Press play and listen until the end.']},
    'first-echo':{title:'First echo',unit:'phrases',steps:['Open Echo and listen to the short tune.','Play the same notes back on your instrument.','Get one tune right.']},
    'three-echoes':{title:'Three echoes',unit:'phrases',steps:['Open Echo.','Listen, then play each tune back.','Get three tunes right. They can be on different days.']},
    'one-minute':{title:'One minute of music',unit:'seconds',steps:['Play in Pitch Trainer with the microphone on.','All your playing time adds up, even across days.','Reach 60 seconds of playing.']},
    'rhythm-rocket':{title:'Rhythm Rocket',unit:'flights',steps:['Open Rhythm Rocket.','Choose the microphone or tap mode.','Finish a rhythm flight with at least 60% timing.']},
  },
  medals:{'first-step':'First step','rising-star':'Rising star','music-hero':'Music hero','all-rounder':'All-rounder'},
};

const fr:Copy={
  eyebrow:'Mini-missions',title:'Petits pas, grands sons',
  intro:'Chaque mission est un petit exercice. Joue comme d’habitude : la mission se termine toute seule quand tu la réussis. Prends ton temps, il n’y a pas de chrono.',
  level:'Niveau',xp:'XP',toNext:n=>`Encore ${n} XP jusqu’au niveau suivant`,levelProgress:'Progression vers le niveau suivant',
  allComplete:'Bravo ! Toutes les missions sont réussies.',
  missionsDone:(d,t)=>`${d} types de missions sur ${t} réussis au moins une fois`,
  missionsHeading:'Tes missions',missionsNote:'Chaque niveau réussi débloque un objectif plus difficile et davantage de XP.',
  howTo:'Comment faire',done:'Réussie',todo:'Pas encore',progressLabel:(t,v,n)=>`${t} : ${v} sur ${n}`,
  open:{pitch:'Ouvrir Pitch Trainer',composer:'Ouvrir le compositeur',echo:'Ouvrir Écho',rhythm:'Ouvrir Rhythm Rocket'},
  openLabel:t=>`Commencer la mission : ${t}`,
  medalsHeading:'Médailles',medalsNote:'Réussis des missions pour débloquer des médailles.',unlocked:'Débloquée',locked:'Verrouillée',
  requirement:n=>n===1?'Réussir 1 mission':`Réussir ${n} missions`,medalLabel:(m,s,r)=>`Médaille ${m}, ${s}. ${r}.`,
  saveTitle:'Où est enregistrée ma progression ?',
  saveOn:'Tes XP et tes médailles sont enregistrés seulement sur cet appareil, dans ce navigateur. Un autre appareil ou navigateur recommence à zéro.',
  saveOff:'L’enregistrement n’est pas possible pour le moment. Ta progression sera perdue si tu fermes ou recharges la page. La navigation privée peut en être la cause.',
  missions:{
    'first-sound':{title:'Premier son',unit:'secondes',steps:['Ouvre Pitch Trainer et appuie sur le bouton du micro.','Joue n’importe quelle note sur ton instrument.','Continue jusqu’à avoir joué 5 secondes en tout.']},
    'steady-tone':{title:'Note stable',unit:'secondes',steps:['Choisis une note cible dans Pitch Trainer.','Joue cette note et tiens-la bien droite.','Reste juste pendant 3 secondes sans t’arrêter.']},
    'three-notes':{title:'Trois notes',unit:'notes',steps:['Dans Pitch Trainer, choisis une note que tu sais jouer.','Joue-la juste pendant 1 seconde.','Fais pareil avec deux autres notes, comme do, ré et mi.']},
    'first-melody':{title:'Première mélodie',unit:'notes',steps:['Ouvre le compositeur.','Mets au moins 4 blocs de notes dans ta mélodie.','Appuie sur lecture et écoute jusqu’à la fin.']},
    'two-bars':{title:'Deux mesures',unit:'mesures',steps:['Ouvre le compositeur.','Écris des notes dans au moins 2 mesures.','Appuie sur lecture et écoute jusqu’à la fin.']},
    'first-echo':{title:'Premier écho',unit:'phrases',steps:['Ouvre Écho et écoute le petit air.','Rejoue les mêmes notes sur ton instrument.','Réussis un air.']},
    'three-echoes':{title:'Trois échos',unit:'phrases',steps:['Ouvre Écho.','Écoute, puis rejoue chaque air.','Réussis trois airs. Tu peux le faire sur plusieurs jours.']},
    'one-minute':{title:'Une minute de musique',unit:'secondes',steps:['Joue dans Pitch Trainer avec le micro allumé.','Tout ton temps de jeu s’additionne, même sur plusieurs jours.','Atteins 60 secondes de jeu.']},
    'rhythm-rocket':{title:'Fusée rythmique',unit:'vols',steps:['Ouvre Rhythm Rocket.','Choisis le micro ou le mode tap.','Termine un vol rythmique avec au moins 60 % de précision.']},
  },
  medals:{'first-step':'Premier pas','rising-star':'Étoile montante','music-hero':'Héros de la musique','all-rounder':'Champion complet'},
};

const de:Copy={
  eyebrow:'Mini-Missionen',title:'Kleine Schritte, große Töne',
  intro:'Jede Mission ist eine kurze Übung. Spiele einfach wie immer: Die Mission ist von selbst erledigt, wenn du sie schaffst. Lass dir Zeit, es gibt keine Uhr.',
  level:'Level',xp:'XP',toNext:n=>`Noch ${n} XP bis zum nächsten Level`,levelProgress:'Fortschritt zum nächsten Level',
  allComplete:'Geschafft! Alle Missionen sind abgeschlossen.',
  missionsDone:(d,t)=>`${d} von ${t} Missionsarten mindestens einmal geschafft`,
  missionsHeading:'Deine Missionen',missionsNote:'Jedes abgeschlossene Level schaltet ein schwierigeres Ziel und mehr XP frei.',
  howTo:'So geht’s',done:'Geschafft',todo:'Noch nicht',progressLabel:(t,v,n)=>`${t}: ${v} von ${n}`,
  open:{pitch:'Pitch Trainer öffnen',composer:'Komponist öffnen',echo:'Echo öffnen',rhythm:'Rhythm Rocket öffnen'},
  openLabel:t=>`Mission starten: ${t}`,
  medalsHeading:'Medaillen',medalsNote:'Schaffe Missionen, um Medaillen freizuschalten.',unlocked:'Freigeschaltet',locked:'Gesperrt',
  requirement:n=>n===1?'1 Mission schaffen':`${n} Missionen schaffen`,medalLabel:(m,s,r)=>`Medaille ${m}, ${s}. ${r}.`,
  saveTitle:'Wo wird mein Fortschritt gespeichert?',
  saveOn:'Deine XP und Medaillen werden nur auf diesem Gerät in diesem Browser gespeichert. Auf einem anderen Gerät oder Browser fängst du neu an.',
  saveOff:'Speichern ist gerade nicht möglich. Dein Fortschritt geht verloren, wenn du die Seite schließt oder neu lädst. Privates Surfen kann der Grund sein.',
  missions:{
    'first-sound':{title:'Erster Ton',unit:'Sekunden',steps:['Öffne Pitch Trainer und drücke den Mikrofon-Knopf.','Spiele irgendeinen Ton auf deinem Instrument.','Spiele weiter, bis du insgesamt 5 Sekunden gespielt hast.']},
    'steady-tone':{title:'Ruhiger Ton',unit:'Sekunden',steps:['Wähle in Pitch Trainer einen Zielton.','Spiele diesen Ton und halte ihn schön ruhig.','Bleibe 3 Sekunden lang sauber, ohne aufzuhören.']},
    'three-notes':{title:'Drei Töne',unit:'Töne',steps:['Wähle in Pitch Trainer einen Ton, den du spielen kannst.','Spiele ihn 1 Sekunde lang sauber.','Mache das Gleiche mit zwei anderen Tönen, zum Beispiel do, re und mi.']},
    'first-melody':{title:'Erste Melodie',unit:'Töne',steps:['Öffne den Komponisten.','Setze mindestens 4 Notenblöcke in deine Melodie.','Drücke auf Abspielen und höre bis zum Ende zu.']},
    'two-bars':{title:'Zwei Takte',unit:'Takte',steps:['Öffne den Komponisten.','Schreibe Noten in mindestens 2 Takte.','Drücke auf Abspielen und höre bis zum Ende zu.']},
    'first-echo':{title:'Erstes Echo',unit:'Melodien',steps:['Öffne Echo und höre dir die kurze Melodie an.','Spiele dieselben Töne auf deinem Instrument nach.','Schaffe eine Melodie richtig.']},
    'three-echoes':{title:'Drei Echos',unit:'Melodien',steps:['Öffne Echo.','Höre zu und spiele jede Melodie nach.','Schaffe drei Melodien. Das darf auch an verschiedenen Tagen sein.']},
    'one-minute':{title:'Eine Minute Musik',unit:'Sekunden',steps:['Spiele in Pitch Trainer mit eingeschaltetem Mikrofon.','Deine ganze Spielzeit zählt zusammen, auch über mehrere Tage.','Erreiche 60 Sekunden Spielzeit.']},
    'rhythm-rocket':{title:'Rhythmus-Rakete',unit:'Flüge',steps:['Öffne Rhythm Rocket.','Wähle Mikrofon oder Tippmodus.','Schließe einen Rhythmusflug mit mindestens 60 % Timing ab.']},
  },
  medals:{'first-step':'Erster Schritt','rising-star':'Aufsteigender Stern','music-hero':'Musikheld','all-rounder':'Alleskönner'},
};

const lb:Copy={
  eyebrow:'Mini-Missiounen',title:'Kleng Schrëtt, grouss Téin',
  intro:"All Missioun ass eng kuerz Übung. Spill einfach wéi ëmmer: D'Missioun ass ferdeg, wanns du se packs. Huel der Zäit, et gëtt keng Auer.",
  level:'Level',xp:'XP',toNext:n=>`Nach ${n} XP bis bei den nächste Level`,levelProgress:'Fortschrëtt bis bei den nächste Level',
  allComplete:'Super! All Missioune si gepackt.',
  missionsDone:(d,t)=>`${d} vun ${t} Missiounszorten op d’mannst eemol gepackt`,
  missionsHeading:'Deng Missiounen',missionsNote:'All gepackten Niveau schalt e méi schwéiert Zil a méi XP fräi.',
  howTo:'Esou geet et',done:'Gepackt',todo:'Nach net',progressLabel:(t,v,n)=>`${t}: ${v} vun ${n}`,
   open:{pitch:'Toun trainer opmaachen',composer:'Komponist opmaachen',echo:'Echo opmaachen',rhythm:'Rhythm Rocket opmaachen'},
  openLabel:t=>`Missioun ufänken: ${t}`,
  medalsHeading:'Medaillen',medalsNote:'Pack Missiounen, fir Medaillen fräizeschalten.',unlocked:'Fräigeschalt',locked:'Gespaart',
  requirement:n=>n===1?'1 Missioun packen':`${n} Missioune packen`,medalLabel:(m,s,r)=>`Medail ${m}, ${s}. ${r}.`,
  saveTitle:'Wou gëtt mäi Fortschrëtt gespäichert?',
  saveOn:'Deng XP a Medaillen ginn nëmmen op dësem Apparat an dësem Browser gespäichert. Op engem aneren Apparat oder Browser fänks du nei un.',
  saveOff:'Späicheren ass grad net méiglech. Däi Fortschrëtt geet verluer, wann s du d’Säit zoumaachs oder nei lues. Privat Surfen kann de Grond sinn.',
  missions:{
     'first-sound':{title:'Éischten Toun',unit:'Sekonnen',steps:['Maach Toun trainer op an dréck op de Mikro-Knäppchen.','Spill iergendeen Toun op dengem Instrument.','Spill weider, bis s du am Ganzen 5 Sekonne gespillt hues.']},
     'steady-tone':{title:'Rouegen Toun',unit:'Sekonnen',steps:['Wiel am Toun trainer en Zilltoun.','Spill dësen Toun an hal e schéi roueg.','Bleif 3 Sekonne laang propper, ouni opzehalen.']},
     'three-notes':{title:'Dräi Téin',unit:'Téin',steps:['Wiel am Toun trainer en Toun, deen s du spille kanns.','Spill e 1 Sekonn laang propper.','Maach datselwecht mat zwee aneren Téin, zum Beispill do, re a mi.']},
    'first-melody':{title:'Éischt Melodie',unit:'Téin',steps:['Maach de Komponist op.','Setz mindestens 4 Noteblocken an deng Melodie.','Dréck op Ofspillen a lauschter bis zum Schluss.']},
    'two-bars':{title:'Zwee Täkt',unit:'Täkt',steps:['Maach de Komponist op.','Schreif Noten an op d’mannst 2 Täkt.','Dréck op Ofspillen a lauschter bis zum Schluss.']},
    'first-echo':{title:'Éischten Echo',unit:'Melodien',steps:['Maach Echo op a lauschter déi kuerz Melodie.','Spill déiselwecht Téin op dengem Instrument no.','Pack eng Melodie richteg.']},
    'three-echoes':{title:'Dräi Echoen',unit:'Melodien',steps:['Maach Echo op.','Lauschter a spill all Melodie no.','Pack dräi Melodien. Dat dierf och un ënnerschiddlechen Deeg sinn.']},
      'one-minute':{title:'Eng Minutt Musek',unit:'Sekonnen',steps:['Spill am Toun trainer mat ageschaltem Mikro.','Deng ganz Spillzäit zielt zesummen, och iwwer e puer Deeg.','Erreech 60 Sekonne Spillzäit.']},
      'rhythm-rocket':{title:'Rhythmus-Rakéit',unit:'Flich',steps:['Maach Rhythm Rocket op.','Wiel de Mikro oder de Tipp-Modus.','Pack e Rhythmusfluch mat op d’mannst 60 % Timing.']},
  },
  medals:{'first-step':'Éischte Schrëtt','rising-star':'Opgoende Stär','music-hero':'Museksheld','all-rounder':'Alleskenner'},
};

export const MISSIONS_COPY:Record<LanguageCode,Copy>={en,fr,de,lb};
export function missionsCopy(language:LanguageCode):Copy{return MISSIONS_COPY[language]??en}
