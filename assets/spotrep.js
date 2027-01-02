/* SPOTREP. Rubrique : « #Titre|clé|phrases ». Champ : « acteurs|Libellé (? = facultatif)|champs de la fiche|choix (* = plusieurs) ».
   N notificateur, C commune/chef de service, L laboratoire, Z zone. {1} = réponse au 1er champ de la rubrique. */
(function () {
const OUI = 'Oui;Non;Inconnu';
const TETE = `#Identification|ident|Il s’agit de {1}, de sexe {2}, âgé(e) de {3}.~Cas notifié le {4} par {5}.
N|Nom du cas|nom+prenoms
N|Sexe|sexe|M;F
N|Âge|ageAns,ageMois,ageDebutJours
N|Date de notification|dateNotification
N|Notificateur et téléphone|notifNom+notifTel
#Localisation précise avec adresse|N_adresse|Le cas réside dans la commune de {1}, arrondissement de {2}, village/quartier {3}.~Repère : {4}.~Contact : {5}.
N|Commune|comResidence
N|Arrondissement|arrondissement
N|Village / quartier|village+quartier
N|?Repère|adresse
N|Téléphone|telephone,tel
N|?Coordonnées GPS|gps
N|Milieu|milieu|Urbain;Rural
`;
const FIN = `#Classification et évolution|Z_classif|Le cas est classé « {1} ».~Évolution : {2}.
Z|Classification||Suspect;Probable;Confirmé;Écarté
NZ|Évolution|evolution|En cours de traitement;Guéri;Décédé;Référé;Inconnu
NZ|?Date du décès|dateDeces
`;
const FHV = TETE + `#Profil socio-démographique|N_profil|
N|Profession|profession|Cultivateur;Commerçant;Élève/étudiant;Ménagère;Agent de santé;Artisan;Autre
N|Statut matrimonial|matrimonial|Célibataire;Marié(e);Veuf(ve);Divorcé(e);Non applicable
N|Niveau d’instruction|niveau|Aucun;Primaire;Secondaire;Supérieur
N|Nationalité|nationalite|Béninoise;Autre
#Histoire de la maladie et signes|N_histoire|Le début des signes remonte au {1}.~Le patient a consulté le {2}.~Il présente : {3}.
N|Date de début|dateDebut,fievreDate,eruptionDate
N|Date de consultation|dateConsultation
N|Signes|symptomes+alertes+saignements+fievre+eruption+cephalees+lymphadenopathie+myalgie+asthenie|*Fièvre;Éruption;Céphalées;Adénopathies;Myalgies;Asthénie;Vomissements;Diarrhée;Douleur abdominale;Maux de gorge;Conjonctivite;Difficulté respiratoire;Ictère;Saignements
#Risque d’exposition ou de contamination|N_expo|Expositions rapportées : {1}.~Voyage : {2}.~Moyens de transport : {3}.~Contact du transporteur : {4}.
N|Expositions|contactCadavre,voyage|*Voyage;Contact avec un malade;Soins à un malade;Contact avec un cadavre;Participation à des funérailles;Contact avec des liquides biologiques;Accident d’exposition au sang;Contact avec des rongeurs;Contact avec des singes;Consommation de viande de brousse;Contact avec d’autres animaux;Rapports sexuels à risque;Aucune;Inconnue
N|?Voyage : lieu et dates|voyage|
N|?Moyens de transport||*À pied;Vélo;Moto / taxi-moto;Tricycle;Voiture / taxi;Minibus / bus;Ambulance;Pirogue / bateau;Train;Avion
N|?Contact du transporteur||
#Actions menées|C_actions|Actions menées : {1}.
C|Actions|priseEnCharge|*Isolement;Prise en charge;Prélèvement;Désinfection;Listage des contacts;Sensibilisation;Information de la zone
#Gestion et nombre de contacts|C_contacts|{1} contact(s) recensé(s), dont {2} suivi(s).
C|Nombre de contacts|nbContacts
C|Contacts suivis|
#Prélèvement et résultats|N_prelev|Prélèvement : {1}, le {2}.~Envoi au laboratoire le {3}.~Résultat : {4}, le {5}.
N|Type de prélèvement|prelType,prelevement|Sang;Liquide de lésion;Croûte;Écouvillon;Aucun
NL|Date de prélèvement|datePrelevement
L|?Date d’envoi|dateEnvoi
L|?Résultat|resPcr|Positif;Négatif;Indéterminé;En attente
L|?Date du résultat|dateResultat
`;
const M = {
fhv: ['Fièvre hémorragique virale', FHV + `#Itinéraire des cas confirmés|Z_itin|\n` + FIN],
mpox: ['Mpox', FHV + `#Description des lésions|N_images|Lésions : {1}.\nN|?Siège des lésions||*Visage;Bouche;Tronc;Membres;Paumes et plantes;Région génitale\n#Itinéraire des cas confirmés|Z_itin|\n` + FIN],
rage: ['Rage humaine', TETE + `#Profil socio-démographique|N_profil|
N|Profession|profession
N|Niveau scolaire|niveau|Aucun;Primaire;Secondaire;Supérieur
N|Statut matrimonial|matrimonial|Célibataire;Marié(e);Veuf(ve);Divorcé(e);Non applicable
N|Nationalité|nationalite|Béninoise;Autre
#Histoire de la maladie|N_histoire|Exposé(e) le {1}, le cas a présenté les premiers signes le {2}.~Consultation le {3}.~Itinéraire thérapeutique : {4}.
N|Date de l’exposition|dateExposition
N|?Lieu de l’exposition|
N|?Heure de consultation ou d’admission|
N|Date de début des signes|dateDebut
N|Date de consultation|dateConsultation
N|Itinéraire thérapeutique|
#Signes cliniques|N_signes|Signes observés : {1}.~Forme {2}.
N|Signes|symptomes+symptomesAutres|*Fièvre;Céphalées;Douleurs dans la nuque;Nausées;Picotements au site de la morsure;Anxiété;Agitation;Comportement agressif;Hallucinations;Hydrophobie;Aérophobie;Hypersalivation;Photophobie;Paralysie;Altération de la conscience;Coma
N|Forme||Furieuse;Paralytique;Indéterminée
#Exposition|N_expo|Nature de l’exposition : {1}, siège : {2}.~Catégorie OMS {3}.~Circonstances : {4}.~Saignement : {5}.
N|Nature||*Morsure;Griffure;Léchage sur peau lésée;Léchage d’une muqueuse;Manipulation d’un animal
N|Siège|localisation|*Tête et cou;Tronc;Membres thoraciques;Mains / doigts;Membres pelviens
N|Catégorie OMS||I;II;III
N|Circonstances||Morsure provoquée;Morsure non provoquée;Inconnues
N|La lésion a-t-elle saigné ?||Oui;Non
#Animal en cause|N_animal|L’animal est : {1} ({2}).~Vacciné : {3}.~Dernière dose : {4}.
N|Animal|animal+animalAutre|Chien;Chat;Singe;Chauve-souris;Autre
N|Statut|animalType|Domestique;Errant;Sauvage
N|Vacciné|animalVacc|${OUI}
N|?Dernière dose|animalDerniereDose
#Devenir de l’animal|Z_devenir|Mise en observation : {1}.~Devenir : {2}.~Services vétérinaires informés : {3}.
Z|Observation|animalIsole|${OUI}
Z|Devenir|animalDevenir|Vivant;Mort;Abattu;Disparu;Inconnu
Z|Vétérinaires informés||${OUI}
#Soins de la plaie, vaccin et sérum|N_soins|Soins reçus : {1}.~En l’absence de vaccination : {2}.
N|Soins|priseEnCharge+priseEnChargeAutre|*Lavage à l’eau et au savon;Antiseptique;Antibiotique;Sérum antitétanique;Vaccin antirabique;Sérum antirabique;Aucun
N|?Raison si pas de vaccin ou de sérum||Indisponible;Coût;Refus;Consultation tardive
#Prélèvement et résultat|N_prelev|Prélèvement : {1}.~Résultat : {2}.
N|?Prélèvement|prelevements|*Salive;Biopsie de peau;LCR;Sérum
L|?Résultat||Positif;Négatif;En attente
#Investigation et riposte|Z_riposte|{1} personne(s) exposée(s) au même animal.~Actions de riposte : {2}.
Z|Autres personnes exposées|
Z|Actions|animalTraite|*Recherche des exposés;Vaccination des exposés;Vaccination des chiens;Abattage des chiens errants;Sensibilisation
` + FIN],
tetanos_neonatal: ['Tétanos néonatal', TETE + `#Profil de la mère et du père|N_profil|La mère, {1}, âgée de {2} ans, a pour profession {3}.~Le père, {4}, a pour profession {5}.
N|Nom de la mère|mere
N|Âge de la mère|
N|Profession de la mère|
N|Nom du père|pere
N|Profession du père|
#Histoire de la maladie et signes|N_signes|Tétée et cri normaux les deux premiers jours : {1}.~Les signes ont débuté le {2}.~Signes observés : {3}.~État du cordon : {4}.~Forme {5}.
N|Tétée et cri normaux|cri|${OUI}
N|Date de début|dateDebut
N|Signes|arretSuccion+raideur+spasmes+dosArche+autresSignes|*Refus de téter;Trismus;Raideur généralisée;Convulsions / spasmes;Opisthotonos;Fièvre;Détresse respiratoire
N|État du cordon||Propre et sec;Humide;Suintant / purulent;Rougeur péri-ombilicale;Déjà tombé
N|Forme||Bénigne;Modérée;Grave
#Vaccination et suivi prénatal de la mère|N_vaccin|Mère vaccinée : {1} ({2} dose(s)).~Source : {3}.~Visites prénatales : {4}.
N|Mère vaccinée (Td)|vaccTd|${OUI}
N|Nombre de doses|nbDosesTd
N|Source|carteVue|Carte vue;Registre du CS;Déclaration de la mère
N|Nombre de CPN|nbVisitesPrenatales
#Conditions de l’accouchement|N_accouch|L’accouchement a eu lieu : {1}.~Mode : {2}.~Accoucheur : {3}.~Section du cordon : {4}.
N|Lieu|lieuNaissance+naissanceCs|Hôpital;Centre de santé;Clinique privée;Domicile avec personnel qualifié;Domicile avec aide non qualifiée;Domicile sans aide;En route
N|Mode||Voie basse normale;Voie basse instrumentale;Césarienne programmée;Césarienne en urgence
N|Accoucheur|sageFemme,infirmier|Gynécologue;Médecin;Sage-femme;Infirmier(e);Accoucheuse traditionnelle;Parent;Autre
N|Instrument|lameSterile|Lame stérile neuve;Ciseaux stérilisés;Lame ou ciseaux réutilisés;Autre
#Soins du cordon et autres portes d’entrée|N_cordon|Soins du cordon : {1}.~Autres portes d’entrée : {2}.
N|Produits appliqués|soinsCordonDecrire,soinsCordon|*Alcool;Chlorhexidine;Beurre de karité;Cendre;Plantes;Rien
N|Autres portes d’entrée||*Aucune;Circoncision;Percement des oreilles;Scarifications;Injection
#Prise en charge et investigation|Z_invest|Prise en charge : {1}.~Td administré à la mère : {2}.~Actions : {3}.~Porte d’entrée probable : {4}.
NZ|Prise en charge|admis,opd|Hospitalisé;Ambulatoire;Référé
Z|Td à la mère après notification|tdApres|${OUI}
Z|Actions de riposte||*Recherche d’autres cas;Vaccination Td des femmes;Sensibilisation;Formation des accoucheurs
Z|Porte d’entrée probable||Cordon;Circoncision;Oreilles;Scarification;Inconnue
` + FIN]
};
const TITRES = {"rage": ["SpotRep de rage humaine", "Définition de cas suspect (Guide technique SIMR 3ème édition) : toute personne suspectée d'avoir été en contact avec un animal enragé et présentant au moins l'un des signes suivants : céphalées, douleurs dans la nuque, nausées, fièvre, hydrophobie, anxiété, agitation, sensations de picotement anormales ou douleurs au site de la morsure. Cas confirmé : cas suspect confirmé en laboratoire. Toutes les rubriques sont obligatoires : écrire « Inconnu » ou « Non applicable » plutôt que laisser une case vide."], "tetanos_neonatal": ["SpotRep de tétanos néonatal", "Définition de cas suspect (Guide technique SIMR 3ème édition) : tout nouveau-né ayant une capacité normale de téter et de pleurer pendant les deux premiers jours de sa vie et qui, entre le 3e et le 28e jour, ne peut téter normalement et devient raide ou a des convulsions ou les deux. Aucune confirmation de laboratoire n'est recommandée. Toutes les rubriques sont obligatoires : écrire « Inconnu » ou « Non applicable » plutôt que laisser une case vide."], "fhv": ["SpotRep de fièvre hémorragique virale", ""], "mpox": ["SpotRep de Mpox", ""]};
const PLAN = {"fhv": [["Date de rédaction", "{Redaction}"], ["Date de notification", "{Date de notification}"], ["Heure de notification", "{Heure}"], ["Nom du cas", "Il s’agit de {Nom du cas}.~[Sexe=M]Le cas est de sexe masculin.~[Sexe=F]Le cas est de sexe féminin.~Âge : {Âge}."], ["Nom et téléphone du notificateur", "Le cas a été notifié par {Notificateur}.~Qualification : {Qualification}.~Il est joignable au {TelNotif}."], ["# 1. Généralités et clinique"], ["Histoire de la maladie", "Le début des signes remonte au {Date de début}.~Le patient a consulté le {Date de consultation}.~Il présentait : {+Signes}."], ["Localisation précise du sujet avec adresse", "Le cas réside dans la commune de {Commune}.~Arrondissement : {Arrondissement}.~Village ou quartier : {Village / quartier}.~[Milieu=Urbain]Il s’agit d’un milieu urbain.~[Milieu=Rural]Il s’agit d’un milieu rural.~Repère : {Repère}.~Contact téléphonique : {Téléphone}.~Coordonnées GPS : {Coordonnées GPS}."], ["Profil socio-démographique", "Profession : {+Profession}.~Statut matrimonial : {+Statut matrimonial}.~Niveau d’instruction : {+Niveau d’instruction}.~Nationalité : {Nationalité}."], ["Signes cliniques", "Les signes observés sont : {+Signes}."], ["Risque d’exposition ou de contamination", "L’interrogatoire retrouve les expositions suivantes : {+Expositions}."], ["# 2. Actions menées et prélèvement des échantillons"], ["Actions menées", "Les actions menées sont : {+Actions}."], ["Prélèvement et résultats", "Un prélèvement ({+Type de prélèvement}) a été réalisé.~Date du prélèvement : {Date de prélèvement}.~Il a été envoyé au laboratoire le {Date d’envoi}.~Le résultat est {+Résultat}.~Date du résultat : {Date du résultat}."], ["Gestion et nombre de contacts", "Nombre de contacts recensés : {Nombre de contacts}.~Contacts suivis : {Contacts suivis}."], ["# 3. Classification provisoire du cas"], ["Classification du cas", "Le cas est classé « {+Classification} »."], ["Évolution", "Évolution : {+Évolution}.~Le décès est survenu le {Date du décès}."]], "mpox": [["Date de rédaction", "{Redaction}"], ["Date de notification", "{Date de notification}"], ["Heure de notification", "{Heure}"], ["Nom du cas", "Il s’agit de {Nom du cas}.~[Sexe=M]Le cas est de sexe masculin.~[Sexe=F]Le cas est de sexe féminin.~Âge : {Âge}."], ["Nom et téléphone du notificateur", "Le cas a été notifié par {Notificateur}.~Qualification : {Qualification}.~Il est joignable au {TelNotif}."], ["# 1. Généralités et clinique"], ["Histoire de la maladie", "Le début des signes remonte au {Date de début}.~Le patient a consulté le {Date de consultation}.~Il présentait : {+Signes}."], ["Localisation précise du sujet avec adresse", "Le cas réside dans la commune de {Commune}.~Arrondissement : {Arrondissement}.~Village ou quartier : {Village / quartier}.~[Milieu=Urbain]Il s’agit d’un milieu urbain.~[Milieu=Rural]Il s’agit d’un milieu rural.~Repère : {Repère}.~Contact téléphonique : {Téléphone}.~Coordonnées GPS : {Coordonnées GPS}."], ["Profil socio-démographique", "Profession : {+Profession}.~Statut matrimonial : {+Statut matrimonial}.~Niveau d’instruction : {+Niveau d’instruction}.~Nationalité : {Nationalité}."], ["Signes cliniques", "Les signes observés sont : {+Signes}."], ["Risque d’exposition ou de contamination", "L’interrogatoire retrouve les expositions suivantes : {+Expositions}."], ["# 2. Actions menées et prélèvement des échantillons"], ["Actions menées", "Les actions menées sont : {+Actions}."], ["Prélèvement et résultats", "Un prélèvement ({+Type de prélèvement}) a été réalisé.~Date du prélèvement : {Date de prélèvement}.~Il a été envoyé au laboratoire le {Date d’envoi}.~Le résultat est {+Résultat}.~Date du résultat : {Date du résultat}."], ["Gestion et nombre de contacts", "Nombre de contacts recensés : {Nombre de contacts}.~Contacts suivis : {Contacts suivis}."], ["Description des lésions", "Les lésions siègent au niveau suivant : {+Siège des lésions}."], ["# 3. Classification provisoire du cas"], ["Classification du cas", "Le cas est classé « {+Classification} »."], ["Évolution", "Évolution : {+Évolution}.~Le décès est survenu le {Date du décès}."]], "rage": [["Dates", "Date de rédaction : {Redaction}.~\nDate et heure de notification : {Date de notification}{HeureN}.~\nDate et heure de consultation ou d’admission : {Consult}{HeureC}."], ["Nom du cas", "Nom et prénoms : {Nom du cas}~[Sexe=M]\nSexe : masculin~[Sexe=F]\nSexe : féminin~\nÂge : {Âge}"], ["FS notifiante / N° EPID", "La structure notifiante est {FS}.~Le numéro EPID est {EPID}."], ["Nom et téléphone du notificateur", "Le cas a été notifié par {Notificateur}.~Qualification : {Qualification}.~Il est joignable au {TelNotif}."], ["# 1. Généralités et clinique"], ["Histoire de la maladie", "Il s’agit de {Nom du cas}, âge : {Âge}, résidant dans la commune de {Commune}.~Le cas a été exposé le {Date de l’exposition} ({+Nature}).~L’animal en cause : {+Animal}.~Les premiers signes sont apparus le {Date de début des signes}, marqués par : {+Signes}.~Itinéraire thérapeutique : {Itinéraire thérapeutique}.~Le cas a consulté le {Date de consultation}."], ["Localisation précise du cas avec adresse", "Le cas réside dans la commune de {Commune}.~Arrondissement : {Arrondissement}.~Village ou quartier : {Village / quartier}.~[Milieu=Urbain]Il s’agit d’un milieu urbain.~[Milieu=Rural]Il s’agit d’un milieu rural.~Repère : {Repère}.~Contact téléphonique : {Téléphone}.~Coordonnées GPS : {Coordonnées GPS}."], ["Profil socio-démographique", "Profession : {+Profession}.~Niveau scolaire : {+Niveau scolaire}.~Statut matrimonial : {+Statut matrimonial}.~Nationalité : {Nationalité}."], ["Signes cliniques", "Le cas présente : {+Signes}.~La forme est {+Forme}."], ["# 2. Exposition"], ["Date et lieu de l’exposition", "L’exposition date du {Date de l’exposition}.~Lieu : {Lieu de l’exposition}.~Délai entre l’exposition et les premiers signes : {D1} jour(s).~Délai entre l’exposition et la consultation : {D2} jour(s)."], ["Nature de l’exposition", "Il s’agit d’une exposition de type {+Nature}."], ["Siège et gravité de la lésion", "La lésion siège au niveau suivant : {+Siège}.~Catégorie OMS : {Cat}.~Circonstances : {+Circonstances}."], ["# 3. Animal en cause"], ["Nature et statut de l’animal", "L’animal en cause : {+Animal}.~Son statut : {+Statut}."], ["Statut vaccinal de l’animal", "[Vacciné=Oui]L’animal était vacciné.~[Vacciné=Non]L’animal n’était pas vacciné.~[Vacciné=Inconnu]Le statut vaccinal de l’animal est inconnu.~Dernière dose : {Dernière dose}."], ["Observation et devenir de l’animal", "[Observation=Oui]L’animal a été mis en observation.~[Observation=Non]L’animal n’a pas été mis en observation.~Devenir de l’animal : {+Devenir}."], ["Autres expositions et services vétérinaires", "Autres personnes exposées : {Autres personnes exposées}.~[Vétérinaires informés=Oui]Les services vétérinaires ont été informés.~[Vétérinaires informés=Non]Les services vétérinaires n’ont pas été informés."], ["# 4. Prise en charge après l’exposition"], ["Soins de la plaie et prophylaxie", "Les soins reçus sont : {+Soins}."], ["Doses de vaccin antirabique reçues", "{Doses reçues (date, structure, voie, lot)}"], ["Raison d’une prophylaxie absente ou incomplète", "La raison rapportée est : {+Raison si pas de vaccin ou de sérum}."], ["# 5. Actions menées et prélèvements"], ["Prise en charge du cas", "{Prise en charge du cas}"], ["Prélèvements chez le patient", "Prélèvement réalisé : {+Prélèvement}.~Résultat : {+Résultat}."], ["Contacts du patient", "Personnes exposées à la salive : {Nombre de personnes exposées à la salive}.~Dont vaccinées : {Vaccines}."], ["Investigation", "Début de l’investigation : {Date de notification}.~Investigateurs : {Invest}.~{Investigation (date, investigateurs)}"], ["Riposte", "Les actions de riposte sont : {+Actions}."], ["Risque dans la zone", "{Risque dans la zone}"], ["# 6. Classification et évolution"], ["Classification du cas", "Le cas est classé « {+Classification} »."], ["Évolution", "Évolution : {+Évolution}.~Le décès est survenu le {Date du décès}."]], "tetanos_neonatal": [["Dates", "Rédigé le {Redaction}.~Cas notifié le {Date de notification}.~Admission le {Date d’admission}."], ["Nom du cas", "Il s’agit de {Nom du cas}.~[Sexe=M]Le cas est de sexe masculin.~[Sexe=F]Le cas est de sexe féminin.~Âge : {Âge}."], ["FS notifiante / N° EPID", "La structure notifiante est {FS}.~Le numéro EPID est {EPID}."], ["Nom et téléphone du notificateur", "Le cas a été notifié par {Notificateur}.~Qualification : {Qualification}.~Il est joignable au {TelNotif}."], ["# 1. Généralités et clinique"], ["Histoire de la maladie", "Il s’agit du nouveau-né {Nom du cas}, résidant dans la commune de {Commune}.~Les signes ont débuté le {Date de début}, marqués par : {+Signes}.~L’accouchement a eu lieu : {+Lieu}.~[Mère vaccinée (Td)=Oui]La mère est vaccinée contre le tétanos.~[Mère vaccinée (Td)=Non]La mère n’est pas vaccinée contre le tétanos."], ["Localisation précise de la famille avec adresse", "Le cas réside dans la commune de {Commune}.~Arrondissement : {Arrondissement}.~Village ou quartier : {Village / quartier}.~[Milieu=Urbain]Il s’agit d’un milieu urbain.~[Milieu=Rural]Il s’agit d’un milieu rural.~Repère : {Repère}.~Contact téléphonique : {Téléphone}.~Coordonnées GPS : {Coordonnées GPS}."], ["Profil socio-démographique", "La mère se nomme {Nom de la mère}.~Âge de la mère : {Âge de la mère} ans.~Profession de la mère : {Profession de la mère}.~Le père se nomme {Nom du père}.~Profession du père : {Profession du père}."], ["Signes cliniques", "[Tétée et cri normaux=Oui]La tétée et le cri étaient normaux les deux premiers jours.~[Tétée et cri normaux=Non]La tétée et le cri n’étaient pas normaux les deux premiers jours.~Signes observés : {+Signes}.~État du cordon : {+État du cordon}.~Forme {+Forme}."], ["# 2. Vaccination antitétanique et suivi prénatal de la mère"], ["Mère vaccinée (VAT / Td)", "[Mère vaccinée (Td)=Oui]La mère est vaccinée.~[Mère vaccinée (Td)=Non]La mère n’est pas vaccinée.~[Mère vaccinée (Td)=Inconnu]Le statut vaccinal de la mère est inconnu.~Source : {+Source}."], ["Doses et suivi prénatal", "Nombre de doses reçues : {Nombre de doses}.~Nombre de consultations prénatales : {Nombre de CPN}."], ["# 3. Conditions de l’accouchement"], ["Lieu de l’accouchement", "L’accouchement a eu lieu : {+Lieu}."], ["Mode d’accouchement", "Mode d’accouchement : {+Mode}."], ["Personne ayant fait l’accouchement", "L’accouchement a été fait par : {+Accoucheur}."], ["Section et ligature du cordon", "Instrument de section : {+Instrument}."], ["Hygiène en salle d’accouchement", "{Hygiène à l’accouchement}"], ["# 4. Soins du cordon depuis la naissance"], ["Soins et produits appliqués", "Produits appliqués sur le cordon : {+Produits appliqués}."], ["# 5. Autres portes d’entrée possibles"], ["Gestes et pratiques recherchés", "Portes d’entrée recherchées : {+Autres portes d’entrée}."], ["# 6. Actions menées et riposte"], ["Prise en charge du cas", "Prise en charge : {+Prise en charge}."], ["Vaccination de la mère après la notification", "[Td à la mère après notification=Oui]La mère a reçu le Td après la notification.~[Td à la mère après notification=Non]La mère n’a pas reçu le Td après la notification."], ["Investigation", "{Investigation (date, investigateurs)}"], ["Examens et diagnostic différentiel", "{Examens et diagnostics écartés}"], ["Recherche d’autres cas et riposte communautaire", "Les actions de riposte sont : {+Actions de riposte}."], ["Risque dans la zone", "{Risque dans la zone}"], ["# 7. Source de contamination et classification"], ["Porte d’entrée retenue", "La porte d’entrée probable est : {+Porte d’entrée probable}."], ["Moment et lieu probables", "{Moment et lieu probables}"], ["Classification du cas", "Le cas est classé « {+Classification} »."], ["Évolution", "Évolution : {+Évolution}.~Le décès est survenu le {Date du décès}."]]};
const AJOUTS = {"rage": ["Z|?Doses reçues (date, structure, voie, lot)", "NZ|?Prise en charge du cas", "NZ|?Nombre de personnes exposées à la salive", "NZ|?Nombre de contacts vaccinés", "Z|?Investigation (date, investigateurs)", "Z|?Risque dans la zone"], "tetanos_neonatal": ["N|?Hygiène à l’accouchement", "N|?Lieux de séjour du nouveau-né", "N|?Soins du cordon réalisés", "N|?Autres pratiques", "Z|?Recherche d’autres cas", "Z|?Investigation (date, investigateurs)", "Z|?Examens et diagnostics écartés", "Z|?Risque dans la zone", "Z|?Moment et lieu probables"]};
// Texte rédigé : une phrase dont l'information manque n'est pas écrite
function rediger(modele, v) {
  return modele.split('~').map(p => {
    const c = p.match(/^\[(.+?)=(.+?)\]/);
    if (c) return v(c[1]) === c[2] ? p.slice(c[0].length) : '';
    let manque = false;
    const t = p.replace(/\{(\+?)(.+?)\}/g, (m, min, k) => {
      const x = v(k); if (!x) manque = true;
      return min ? x.split('; ').join(', ').toLowerCase() : x;
    });
    return manque ? '' : t;
  }).filter(x => x).join(' ');
}
const rubriques = s => s.trim().split('\n').reduce((t, l) => {
  const p = l.split('|');
  if (l[0] === '#') t.push({ titre: p[0].slice(1), cle: p[1], phrases: p[2] ? p[2].split('~') : [], champs: [] });
  else {
    const r = t[t.length - 1], opt = p[1][0] === '?', lib = opt ? p[1].slice(1) : p[1];
    r.champs.push({ cle: p[0] + '_' + r.cle.slice(2) + '_' + lib.replace(/[^A-Za-zÀ-ÿ]/g, ''), lib, opt: opt || p[0] === 'L', src: p[2] || '', multi: (p[3] || '')[0] === '*', choix: p[3] ? p[3].replace('*', '').split(';') : null });
  }
  return t;
}, []);
const fr = x => String(x).replace(/\b(\d{4})-(\d\d)-(\d\d)\b/g, '$3/$2/$1');
// « + » réunit les champs de la fiche, « , » prend le premier rempli
function reprise(f, src) {
  const lire = k => { const x = f[k]; return x === undefined || x === null || typeof x === 'object' && !Array.isArray(x) ? '' : fr([].concat(x).join('; ')); };
  if (src === 'ageAns,ageMois,ageDebutJours') return lire('ageAns') > 0 ? lire('ageAns') + ' an(s)' : lire('ageMois') ? lire('ageMois') + ' mois' : lire('ageDebutJours') ? lire('ageDebutJours') + ' jours' : '';
  if (src.indexOf(',') !== -1) return src.split(',').map(lire).find(x => x) || '';
  return src ? src.split('+').map(k => { const x = lire(k); return x === 'Oui' && !/^sage|cri|vacc/.test(k) ? k : x === 'Non' && src.indexOf('+') !== -1 ? '' : x; }).filter(x => x).join(src === 'nom+prenoms' ? ' ' : '; ') : '';
}
  async function registre(zone) {
    const h = U.h, { registre: r } = await U.appel('spotRegistre', {});
    const titres = ['Date et heure', 'Document', 'Fichier', 'Zone sanitaire', 'Transmis par'];
    const val = x => [String(x.le), x.type, x.fichier, x.zone, x.par];
    const excel = () => {
      const csv = [titres].concat(r.map(val)).map(l => l.map(c => '"' + String(c || '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"').join(';')).join('\r\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
      a.download = 'registre-transmissions.csv'; a.click();
    };
    zone.append(h('h1', 'Registre des transmissions au département'), h('button.btn', { type: 'button', onclick: excel }, 'Télécharger pour Excel'),
      r.length ? h('div.defil', h('table.liste', h('thead', h('tr', titres.concat('').map(t => h('th', t)))),
        h('tbody', r.map(x => h('tr', val(x).map(c => h('td', c || '—')), h('td', h('a.btn.sec.petit', { href: x.lien }, 'Ouvrir')))))))
        : h('div.carte.vide', 'Aucune transmission.'));
  }
  async function page(zone, id) {
    const h = U.h;
    if (!id) {
      const { liste } = await U.appel('spotListe', {});
      zone.append(h('h1', 'SPOTREP'), liste.length ? h('div.defil', h('table.liste', h('tbody', liste.map(x => h('tr', h('td', h('b', M[x.type][0] + ' n° ' + x.num)), h('td', x.patient || ''), h('td', x.fs + ' · S' + x.semaine), h('td', x.statut), h('td', h('a.btn.petit', { href: '#/spotrep/' + x.id }, 'Ouvrir'))))))) : h('div.carte.vide', 'Aucun SPOTREP.'));
      return;
    }
    const d = await U.appel('spotLire', { id }), rubs = rubriques(M[d.type][1] + (AJOUTS[d.type] ? '#Autres informations du canevas|N_compl|\n' + AJOUTS[d.type].join('\n') : '')), saisie = {}, fiche = d.fiche || {};
    const droit = k => d.roles.some(r => r === 'Z' || k.split('_')[0].indexOf(r) !== -1 || (r === 'C' && k[0] === 'N'));
    const val = c => saisie[c.cle] !== undefined ? saisie[c.cle] : d.v[c.cle] !== undefined ? d.v[c.cle] : reprise(fiche, c.src);
    const libre = r => saisie[r.cle] !== undefined ? saisie[r.cle] : d.v[r.cle] || '';

    const controle = c => {
      const bloque = !droit(c.cle), v = val(c);
      if (!c.choix) { const i = h('input', { type: 'text', style: 'width:100%', oninput: e => { saisie[c.cle] = e.target.value; } }); i.value = v; i.readOnly = bloque; return i; }
      const norme = s => s.toLowerCase().replace(/’/g, "'").trim();
      const parts = v.split('; ').filter(x => x), coche = o => parts.some(x => norme(x) === norme(o));
      const autres = parts.filter(x => !c.choix.some(o => norme(o) === norme(x)));
      const cases = c.choix.map(o => { const i = h('input', { type: c.multi ? 'checkbox' : 'radio', name: c.cle, value: o, onchange: () => maj() }); i.checked = coche(o); i.disabled = bloque; return i; });
      const plus = h('input', { type: 'text', placeholder: 'Autre réponse', oninput: () => { if (!c.multi && plus.value) cases.forEach(i => { i.checked = false; }); maj(); } });
      plus.value = autres.join('; '); plus.readOnly = bloque;
      const maj = () => { const coches = cases.filter(i => i.checked).map(i => i.value); saisie[c.cle] = (c.multi ? coches.concat(plus.value || []) : coches.length ? coches : [plus.value]).filter(x => x).join('; '); };
      return h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px 16px' }, cases.map((i, n) => h('label', i, ' ' + c.choix[n])), plus);
    };

    const texte = r => {
      const v = r.champs.map(val), pris = {};
      const phrases = r.phrases.map(p => {
        const n = (p.match(/\{\d\}/g) || []).map(x => x[1] - 1);
        if (!n.every(i => v[i])) return '';
        n.forEach(i => { pris[i] = 1; });
        return p.replace(/\{(\d)\}/g, (m, i) => v[i - 1]);
      });
      return phrases.concat(r.champs.map((c, i) => v[i] && !pris[i] ? c.lib + ' : ' + v[i] + '.' : ''), libre(r)).filter(x => x).join(' ');
    };
    const apercu = () => {
      const fermer = () => { doc.remove(); document.body.classList.remove('sr-voir'); window.removeEventListener('hashchange', fermer); };
      const q = fiche.notifQualif || fiche.notifQual || '', notif = () => val(rubs[0].champs.find(c => c.lib === 'Notificateur et téléphone')).split('; ');
      const v = k => {
        const fixes = { FS: d.fs, EPID: d.epid, Qualification: q, Redaction: fr(d.valide ? d.valide.le : new Date().toISOString().slice(0, 10)), Heure: fiche.heureNotification, 'Date d’admission': fr(fiche.dateAdmission || '') };
        if (k in fixes) return fixes[k] || '';
        if (k === 'Notificateur') return notif()[0] || d.auteur || '';
        if (k === 'TelNotif') return notif()[1] || '';
        const lire = l => { const x = rubs.flatMap(r => r.champs).find(y => y.lib === l); return x ? fr(val(x)) : ''; };
        const h2 = x => x ? ' à ' + x : '', jours = (a, b) => { const t = x => { const m = x.match(/(\d\d)\/(\d\d)\/(\d{4})/); return m ? Date.UTC(m[3], m[2] - 1, m[1]) : NaN; }; const n = (t(b) - t(a)) / 864e5; return n >= 0 ? String(n) : ''; };
        if (k === 'HeureN') return h2(fiche.heureNotification);
        if (k === 'HeureC') return h2(lire('Heure de consultation ou d’admission'));
        if (k === 'Consult') return lire('Date de consultation') || fr(fiche.dateAdmission || '');
        if (k === 'Lieu de l’exposition') return lire(k);
        if (k === 'D1') return jours(lire('Date de l’exposition'), lire('Date de début des signes'));
        if (k === 'D2') return jours(lire('Date de l’exposition'), lire('Date de consultation'));
        // catégorie OMS (I, II, III) calculée d'après l'exposition, sans choix manuel
        if (k === 'Cat' || k === 'Catégorie OMS') {
          const n = lire('Nature'), saigne = lire('La lésion a-t-elle saigné ?');
          if (/muqueuse|lésée/.test(n) || /Chauve/.test(lire('Animal'))) return 'III';
          if (/Morsure|Griffure/.test(n)) return saigne === 'Oui' ? 'III' : saigne === 'Non' ? 'II' : /Morsure/.test(n) ? 'III' : 'II';
          return /Manipulation/.test(n) ? 'I' : lire('Catégorie OMS');
        }
        if (k === 'Vaccines') return lire('Nombre de personnes exposées à la salive') > 0 ? lire('Nombre de contacts vaccinés') : '';
        if (k === 'Invest') return (d.auteur || '') + (q ? ' (' + q + ')' : '') + (d.valide && d.valide.par ? ', ' + d.valide.par : '');
        // classification automatique : laboratoire positif = confirmé ; exposition + signes = suspect ; « Écarté » reste une décision de l'équipe
        if (k === 'Classification' && d.type === 'rage') {
          if (/^Positif/.test(lire('Résultat'))) return 'Confirmé';
          const m = lire('Classification'); if (m === 'Écarté' || m === 'Confirmé') return m;
          const signes = lire('Signes'); return lire('Date de début des signes') || (signes && !/^Aucun/i.test(signes)) ? 'Suspect' : '';
        }
        const c = rubs.flatMap(r => r.champs).find(x => x.lib === k);
        return c ? val(c) : '';
      };
      const places = new Set();
      const recit = cle => {
        if (cle[0] === '{') return rediger(cle, v) || 'Non renseigné.';
        const ligne = PLAN[d.type].find(x => x[0].indexOf(cle) === 0);
        const r = rubs.find(x => cle.indexOf(x.titre.split(' ')[0]) === 0);
        if (r) places.add(r.cle);
        // rubriques à choix : toutes les cases sont imprimées, les réponses sont cochées
        const tous = rubs.flatMap(x => x.champs), norme = x => String(x).toLowerCase().replace(/’/g, "'").trim();
        let modele = ligne ? ligne[1] : '';
        const cases = [];
        if (ligne && ligne[0] !== 'Histoire de la maladie') {
          const libs = [...new Set([...modele.matchAll(/\{\+?([^}]+)\}|\[([^=\]]+)=/g)].map(m => { const l = m[1] || m[2]; return l === 'Cat' ? 'Catégorie OMS' : l; }))].map(l => tous.find(c => c.lib === l && c.choix)).filter(c => c);
          libs.forEach(c => {
            const parts = String(c.lib === 'Catégorie OMS' ? v('Cat') : val(c)).split('; ').filter(x => x);
            const ligneCases = c.choix.map(o => (parts.some(x => norme(x) === norme(o)) ? '☒ ' : '☐ ') + o);
            const autres = parts.filter(x => !c.choix.some(o => norme(o) === norme(x)));
            if (autres.length) ligneCases.push('☒ Autre : ' + autres.join(', '));
            cases.push(c.lib + ' :  ' + ligneCases.join('    '));
            const nom = c.lib === 'Catégorie OMS' ? 'Cat' : c.lib;
            modele = modele.split('~').filter(ph => ![nom + '}', '[' + nom + '='].some(k => ph.indexOf('{' + k) !== -1 || ph.indexOf('{+' + k) !== -1 || ph.indexOf(k) === 0)).join('~');
          });
        }
        return [modele ? rediger(modele, v).trim() : '', cases.join('\n'), r ? libre(r) : ''].filter(x => x).join('\n') || 'Non renseigné.';
      };
      const net = x => String(x).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      const corps = window.SPOT_CANEVAS[d.type].replace(/§([^§]+)§/g, (m, cle) => '<p style="white-space:pre-line">' + net(recit(cle)) + '</p>').replace(/N°\s*XX/, 'N° ' + net(d.numero || '……')).replace(/XXX/, M[d.type][0]);
      const feuille = h('div.sr-feuille'); feuille.innerHTML = corps;
      const reste = rubs.filter(r => !places.has(r.cle) && libre(r)).map(r => h('p', r.titre + ' : ' + libre(r)));
      const sig = (t, nom, m) => h('div', h('b', t), h('p', nom || ''), [m && m.s, d.type === 'rage' ? null : m && m.c].filter(x => /^data:image\//.test(x || '')).map(x => h('img', { src: x, alt: t, style: 'max-height:70px;max-width:140px' })));
      const doc = h('div#sr-doc.sr-officiel', { class: 'sr-' + d.type },
        h('div.sr-barre', ['rage', 'fhv', 'mpox'].includes(d.type) ? null : h('button.btn', { type: 'button', onclick: () => window.print() }, 'Télécharger en PDF / Imprimer'), ['rage', 'fhv', 'mpox'].includes(d.type) ? h('button.btn', { type: 'button', onclick: () => window.SpotWord(v, d).catch(e => U.toast(e.message, true)) }, 'Canevas officiel rempli (Word)') : null, h('button.btn.sec', { type: 'button', onclick: fermer }, 'Fermer')),
        feuille, reste);
      // les signatures prennent la place prévue par le canevas
      const signatures = h('div.sr-signe', sig('Rédacteur', d.auteur, d.marques.auteur), sig('Lu et approuvé', d.valide && d.valide.par, d.marques.valide));
      (feuille.querySelector && feuille.querySelector('.sr-ancre') || doc).append(signatures);
      document.body.append(doc); document.body.classList.add('sr-voir'); window.addEventListener('hashchange', fermer);
    };

    // photos des lésions, réduites pour tenir dans la feuille Google
    const reduire = async fichier => {
      const im = await createImageBitmap(fichier), c = document.createElement('canvas');
      for (let cote = 700; cote > 150; cote -= 100) {
        const k = Math.min(1, cote / Math.max(im.width, im.height)); c.width = im.width * k; c.height = im.height * k;
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        const u = c.toDataURL('image/jpeg', 0.7); if (u.length <= 48000) return u;
      }
      throw new Error('Photo trop lourde.');
    };
    const photos = () => {
      const zone = h('div'), charger = async () => {
        try {
          d.photos = (await U.appel('photoListe', { id })).photos; zone.innerHTML = '';
          d.photos.forEach((src, n) => {
            if (src) return zone.append(h('img', { src, style: 'max-width:100%;margin:4px 0' }));
            const i = h('input', { type: 'file', accept: 'image/*', capture: 'environment', onchange: async () => {
              try { await U.appel('photoSave', { id, n, photo: await reduire(i.files[0]) }); U.toast('Photo enregistrée.'); charger(); } catch (e) { U.toast(e.message, true); }
            } });
            zone.append(h('label', 'Photo ' + (n + 1), i));
          });
        } catch (e) { zone.textContent = 'Photos indisponibles (connexion requise).'; }
      };
      charger();
      return h('div.carte', h('h3', 'Photos des lésions'), h('p', 'Demandez l’accord du patient. Évitez le visage ou tout signe permettant de le reconnaître, sauf nécessité clinique.'), zone);
    };

    const envoyer = async extra => {
      const v = Object.assign({}, saisie);
      // à la validation, les reprises de la fiche sont figées avec les saisies
      if (extra.valider) rubs.forEach(r => r.champs.forEach(c => { if (val(c)) v[c.cle] = val(c); }));
      try {
        await U.appel('spotSave', Object.assign({ id, v, requis: [] }, extra));
        U.toast('Enregistré.'); zone.innerHTML = ''; await page(zone, id);
      } catch (e) { U.toast(e.message, true); }
    };
    const bouton = (t, extra) => h('button.btn', { type: 'button', onclick: () => envoyer(extra) }, t);
    let commentaire = '';
    const note = d.roles.length ? h('div.carte', h('label', h('b', 'Commentaire')),
      h('textarea', { rows: 2, style: 'width:100%', oninput: e => { commentaire = e.target.value; } }),
      h('button.btn.sec.petit', { type: 'button', onclick: () => envoyer({ commentaire }) }, 'Envoyer'),
      d.peutValider ? h('button.btn.petit', { type: 'button', onclick: () => envoyer({ commentaire, corriger: true }) }, 'Demander une correction') : null) : null;
    const acteurs = { N: 'notificateur', C: 'commune / chef de service', L: 'laboratoire', Z: 'zone' };
    const carte = r => {
      const miens = r.champs.filter(c => droit(c.cle)), autres = r.champs.filter(c => !droit(c.cle));
      const t = h('textarea', { rows: 2, style: 'width:100%', placeholder: 'Complément libre (facultatif)', oninput: e => { saisie[r.cle] = e.target.value; } });
      t.value = libre(r); t.readOnly = !droit(r.cle);
      const etapes = c => {
        const t = h('textarea', { rows: 3, style: 'width:100%', oninput: () => { saisie[c.cle] = t.value; } }); t.value = val(c); t.readOnly = !droit(c.cle);
        if (!droit(c.cle)) return t;
        const type = h('select', ['Tradipraticien', 'Domicile', 'Pharmacie', 'Centre de santé', 'Hôpital', 'Autre'].map(o => h('option', o)));
        const nom = h('input', { type: 'text', placeholder: 'Nom et lieu' }), date = h('input', { type: 'date' }), nb = h('input', { type: 'number', min: 0, placeholder: 'Jours passés' });
        const ajouter = () => { const e = [type.value, nom.value].filter(x => x).join(' ') + (date.value ? ', le ' + fr(date.value) : '') + (nb.value ? ' (' + nb.value + ' jour(s))' : ''); t.value = [t.value, e].filter(x => x).join(' ; '); saisie[c.cle] = t.value; nom.value = date.value = nb.value = ''; };
        return h('div', t, h('div', type, nom, date, nb, h('button.btn.sec.petit', { type: 'button', onclick: ajouter }, 'Ajouter l’étape')));
      };
      const bloc = c => h('div', { style: 'margin:10px 0', 'data-lib': c.lib }, h('div', h('b', c.lib), h('small', ' · ' + c.cle.split('_')[0].split('').map(x => acteurs[x]).join(', ') + (reprise(fiche, c.src) ? ' · repris de la fiche' : ''))), c.lib === 'Itinéraire thérapeutique' ? etapes(c) : controle(c));
      return h('div.carte', h('h3', r.titre), miens.map(bloc), autres.length ? h('details', h('summary', 'Parties des autres acteurs'), autres.map(bloc)) : null, droit(r.cle) || t.value ? t : null);
    };
          const voirVaccines = () => { const q = l => zone.querySelector('[data-lib="' + l + '"]'), n = q('Nombre de personnes exposées à la salive'), v = q('Nombre de contacts vaccinés'); if (n && v) v.style.display = n.querySelector('input').value > 0 ? '' : 'none'; };
      zone.oninput = voirVaccines; setTimeout(voirVaccines);
      zone.append(h('h1', 'SpotRep : ' + M[d.type][0]),
      h('p', [d.patient, d.fs, 'Semaine S' + d.semaine, 'Notificateur : ' + d.auteur].join(' · ')),
      h('button.btn', { type: 'button', onclick: apercu }, 'Voir le document / PDF'),
      d.peutValider ? (() => {
        const n = h('input', { type: 'number', min: 1, style: 'width:90px' }); n.value = d.numero || '';
        return h('div.carte', h('label', h('b', 'Numéro du cas dans la zone '), n), h('button.btn.petit', { type: 'button', onclick: () => envoyer({ numero: n.value }) }, 'Changer le numéro'));
      })() : h('p', 'Cas n° ' + d.numero + ' dans la zone'),
      h('div', rubs.map(carte)), d.type === 'mpox' ? photos() : null, d.type === 'rage' ? h('a.btn.sec', { href: '#/antirabique' }, 'Suivi antirabique') : null,
      h('div', d.com.map(c => h('div.carte', h('b', c.par + ' · ' + c.le), h('p', c.texte)))), note,
      h('div.pied-form', d.roles.length ? bouton('Enregistrer', {}) : null, d.peutViser ? bouton('Viser', { viser: true }) : null, d.peutValider ? bouton('Valider', { valider: true }) : null,
        h('button.btn.sec', { type: 'button', onclick: apercu }, 'Voir le document / PDF'),
        h('button.btn.sec', { type: 'button', onclick: async () => { zone.innerHTML = ''; await page(zone, id); } }, 'Actualiser')));
  }
  window.Spot = { page, registre };
})();
