# Rapport final - Systeme Hospitalier Interoperable

**Projet** : Systeme Hospitalier Interoperable
**Module** : SOA et Services Web - ESSTHS, 3eme annee Licence Informatique - 2026-2027
**Objectif** : demontrer l'interoperabilite entre des services REST (JAX-RS / Jersey) et un service SOAP
simule representant un systeme d'information hospitalier ancien (JAX-WS / WSDL).
**Donnees** : toutes les donnees (patients, medecins, ordonnances, analyses, resultats) sont fictives.

---

## 1. Presentation

L'application gere les patients, les rendez-vous medicaux, les ordonnances, les analyses de laboratoire et
leurs resultats. Quatre roles utilisent l'interface web : administrateur, receptionniste, medecin et technicien
de laboratoire.

Le scenario principal est le suivant : un receptionniste enregistre un patient et planifie un rendez-vous ;
le medecin ouvre le dossier, redige une ordonnance et demande une analyse ; le service laboratoire transmet
la demande au systeme legacy par SOAP ; le technicien lance l'analyse et recupere le resultat ; le medecin
valide et consulte le resultat.

## 2. Architecture

### 2.1 Principes

- **Un service = une responsabilite = une base de donnees**. Chaque service possede sa base
  (`hospital_patient`, `hospital_appointment`, `hospital_prescription`, `hospital_lab`, `hospital_legacy`).
  Aucun service ne lit la base d'un autre : il passe par son API REST ou par le service SOAP.
- **Communication synchrone** : REST JSON entre services (verification du patient, de l'ordonnance) et
  SOAP XML entre `laboratory-service` et le systeme legacy.
- **Couches imposees** dans chaque service REST : `model`, `repository`, `service` (interface + implementation),
  `resource` (endpoints JAX-RS), `config` (`RestRouter`, `DataSeeder`), gestion d'erreurs commune.
- **Format d'erreur JSON unique** produit par des `ExceptionMapper` partages (`hospital-common`).
- **Saga simple avec compensation** pour la creation d'une analyse (base locale + systeme SOAP).
- Pas de Docker, pas de broker de messages : l'ensemble s'execute directement sur le poste avec Java 21, Maven,
  MariaDB et Node.js, et se lance depuis Eclipse.

### 2.2 Choix techniques

| Sujet | Choix | Version | Justification |
|---|---|---|---|
| Langage | OpenJDK Temurin | 21.0.11 | installe sur le poste |
| Build | Maven multi-module | 3.9.16 | structure du TP3, import Eclipse (m2e) |
| REST | Jakarta REST + Jersey | 3.1.9 | implementation de reference du TP3 |
| Conteneur | Tomcat embarque (Jakarta EE 10) | 10.1.34 | approche Tomcat, demarrage par classe `Main` |
| JSON | Jackson + API JSON Jakarta | 2.17.2 | reponses JSON, dates ISO-8601 |
| Persistance | JPA + Hibernate ORM | 6.6.4 | `persistence.xml`, entites, depots |
| Base de donnees | MariaDB (XAMPP, port 3306) | 10.4.32 | presente et active sur le poste |
| SOAP | Jakarta XML Web Services (JAX-WS RI / Metro) | 4.0.2 | WSDL, XML SOAP, faults types |
| Interface | React + Vite | 18 / 5 | interface moderne demandee |

Le TP utilise d'anciennes versions `javax` (Jersey 1/2, Tomcat 8). Sur Java 21, la pile actuelle `jakarta`
(Jersey 3, Hibernate 6, Metro 4, Tomcat 10.1) est utilisee ; les concepts du cours restent identiques
(`RestRouter`, `web.xml`, `persistence.xml`, couches, WSDL).

### 2.3 Organisation du code

```
hospital-soa/                      7 modules Maven
  hospital-common/                 JSON, CORS, erreurs, Jpa, RestClient
  legacy-lab-soap-contract/        SEI, DTO, faults + WSDL (contrat)
  legacy-lab-soap-service/         systeme legacy SOAP, port 8085
  patient-service/                 REST 8081
  appointment-service/             REST 8082
  prescription-service/            REST 8083
  laboratory-service/              REST 8084 + client JAX-WS
  hospital-frontend/               React + Vite (5173)
  database/init.sql, postman/, scripts/, docs/
```

Le diagramme d'architecture et les diagrammes de sequence sont dans `docs/ARCHITECTURE.md` et `docs/SEQUENCE.md`.

## 3. Les services REST

| Service | Port | Base | Endpoints principaux |
|---|---|---|---|
| patient-service | 8081 | `hospital_patient` | `GET/POST /api/patients`, `GET/PUT/DELETE /api/patients/{id}`, `POST /api/patients/{id}/reactivate` |
| appointment-service | 8082 | `hospital_appointment` | `GET/POST /api/appointments`, `PUT/DELETE /api/appointments/{id}`, `POST /{id}/confirm`, `/complete`, `/cancel`, `GET /api/appointments/availability`, `GET/POST /api/doctors` |
| prescription-service | 8083 | `hospital_prescription` | `GET/POST /api/prescriptions`, `GET/PUT/DELETE /api/prescriptions/{id}`, `POST /{id}/cancel`, `POST /{id}/lab-requests` |
| laboratory-service | 8084 | `hospital_lab` | `GET/POST /api/analyses`, `GET/PUT/DELETE /api/analyses/{id}`, `POST /{id}/start`, `/fetch-result`, `/validate`, `/cancel`, `GET /api/analyses/catalog` |

Chaque service suit le meme modele : `RestRouter` (`@ApplicationPath("/api")`), classe `Main` (Tomcat embarque),
`persistence.xml`, `web.xml` (pour un deploiement Tomcat autonome), ressources, services, depots, entites.

### 3.1 Regles metier principales

- **Patients** : champs obligatoires (nom, prenom, date de naissance, sexe), date de naissance non future,
  format d'email, suppression logique (desactivation) et reactivation.
- **Rendez-vous** : le patient doit exister (appel REST a patient-service, 404 sinon), le medecin doit exister,
  date future, duree 10-240 min, **pas de chevauchement** pour un meme medecin (409), les rendez-vous annules
  ne bloquent plus le creneau, statuts `SCHEDULED -> CONFIRMED -> COMPLETED` ou `CANCELLED`.
- **Ordonnances** : un patient, un medecin, au moins un item (medicament, posologie, frequence, duree, instructions),
  statuts `ACTIVE / COMPLETED / CANCELLED`, possibilite de demander une analyse (relais vers laboratory-service).
- **Analyses** : statuts `REQUESTED -> IN_PROGRESS -> COMPLETED -> VALIDATED` ou `CANCELLED` ; verification du
  patient et de l'ordonnance par REST ; resultat valide par un medecin uniquement.

## 4. Service SOAP legacy

- Endpoint : `http://127.0.0.1:8085/legacy-lab` - WSDL : `http://127.0.0.1:8085/legacy-lab?wsdl`
- Namespace : `http://hospital.essths.tn/legacy/lab`, style document/literal wrapped, SOAP 1.1.
- Operations :
  - `submitAnalysisRequest(patientRef, prescriptionRef, analysisCode, requestedBy)` -> `requestId`, `status=RECEIVED` ;
  - `getAnalysisStatus(requestId)` -> `RECEIVED`, `PROCESSING`, `COMPLETED` (selon le temps ecoule) ;
  - `getAnalysisResult(requestId)` -> valeur, unite, intervalle de reference, interpretation.
- Faults SOAP typees (detail XML) : `InvalidRequestFault` (code d'analyse inconnu, champ manquant),
  `RequestNotFoundFault`, `ResultNotAvailableFault` (resultat pas encore pret), `LegacySystemFault`.
- Le systeme legacy possede sa propre base (`hospital_legacy.legacy_lab_request`) et simule un analyseur
  (environ 5 secondes de traitement, resultats fictifs pour CBC, GLUCOSE, CHOLESTEROL).
- Le client dans `laboratory-service` est un vrai client JAX-WS : chargement du contrat WSDL
  (`wsdl/legacy-lab.wsdl` dans le classpath), messages SOAP XML, timeouts configurables (`SOAP_READ_TIMEOUT_MS`).

### 4.1 Integration REST -> SOAP

```
Requete REST JSON -> laboratory-service -> client JAX-WS -> SOAP/XML -> legacy-lab-soap-service
-> reponse SOAP/XML -> laboratory-service -> reponse REST JSON
```

### 4.2 Traduction des erreurs SOAP

| Evenement SOAP | Reponse REST |
|---|---|
| `InvalidRequestFault` (code inconnu) | 400 Bad Request, analyse compensee en CANCELLED |
| `ResultNotAvailableFault` | 409 Conflict "Result not ready yet" |
| `RequestNotFoundFault` | 409 Conflict |
| service SOAP arrete / timeout | 502 Bad Gateway, analyse compensee en CANCELLED |

## 5. Transaction distribuee : Saga avec compensation

La creation d'une analyse touche deux systemes. La Saga est volontairement simple :

1. validation du patient (REST) et de l'ordonnance (REST) ;
2. etape locale : enregistrement de l'analyse en `REQUESTED` dans `hospital_lab` ;
3. etape distante : appel SOAP `submitAnalysisRequest` ;
4. succes : enregistrement de `legacyRequestId`, reponse `201 Created` ;
5. echec (SOAP indisponible, timeout ou fault invalide) : **compensation** - l'analyse passe en `CANCELLED`
   avec une note "Compensated: ..." et l'appelant recoit `502 Bad Gateway` (ou `400` pour un fault de requete).

La trace de la tentative compensee reste en base, ce qui permet d'auditer l'echec.

## 6. Interface utilisateur

React 18 + Vite, palette blanche / bleu clair, cartes, tableaux, badges de statut, formulaires valides,
etats de chargement et messages d'erreur issus des reponses JSON du backend. La barre laterale filtre les menus
et les actions selon le role selectionne (administrateur, receptionniste, medecin, technicien de laboratoire).
L'interface n'utilise aucune donnee fictive cote client : toutes les donnees viennent des services REST.

Ecrans : tableau de bord, gestion des patients (avec dossier patient : rendez-vous, ordonnances, historique
laboratoire), calendrier des rendez-vous (vue calendrier et liste, filtres medecin / statut / patient, verification
de disponibilite), ordonnances (plusieurs medicaments, demande d'analyse), analyses de laboratoire (demarrer,
recuperer le resultat, valider, annuler), resultats valides.

Captures d'ecran : `docs/screenshots/01-dashboard.png`, `02-appointments-calendar.png`, `03-laboratory.png`,
`04-patients.png`.

## 7. Tests et resultats

- **Tests API automatises** : `node scripts/api-test.mjs` - **56 verifications, 56 succes, 0 echec**.
  Couverture : CRUD patients, rendez-vous (conflits 409, disponibilite, annulation, statuts), ordonnances
  (items multiples, validation), laboratoire (cycle complet, catalogue, erreurs), SOAP direct (WSDL, requete
  valide, 3 faults, XML invalide), integration REST -> SOAP, scenario complet.
- **Collection Postman** : `postman/HospitalSOA.postman_collection.json` (6 dossiers, scripts de test).
- **Tests de defaillance verifies manuellement** :
  - service SOAP arrete -> `POST /api/analyses` : **502** et analyse #18 passee en `CANCELLED` (compensation visible en base) ;
  - patient-service arrete -> `POST /api/appointments` et `POST /api/prescriptions` : **502** ;
  - resultat demande trop tot -> **409** (`ResultNotAvailableFault`) ;
  - code d'analyse inconnu -> **400** (`InvalidRequestFault`) ;
  - chevauchement de rendez-vous -> **409** ; patient inexistant -> **404** ; date passee -> **400**.
- **Parcours dans le navigateur** (vrai Chromium) : creation d'une analyse CHOLESTEROL pour Karim Mansour
  depuis l'interface -> reference legacy `LEG-2026-0007` -> demarrage -> recuperation du resultat
  `192 mg/dL (total cholesterol)` -> validation par le medecin. Les captures montrent les donnees reelles.
- **Persistance** : les donnees restent en base apres redemarrage des services (bases MariaDB).

## 8. Limites et perspectives

- Pas d'authentification par mot de passe : les roles sont selectionnes dans l'interface (suffisant pour la
  demonstration SOA demandee) ; une securite JWT par service serait l'extension naturelle.
- Saga synchrone simple (une seule etape distante) ; une saga multi-etapes avec evenements serait possible
  mais n'apporte rien ici.
- Le systeme legacy est simule (temps de traitement et resultats fictifs) ; le contrat WSDL est stable et
  pourrait etre remplace par un vrai systeme.
- Une passerelle unique (nginx ou Spring Cloud Gateway) pourrait servir l'interface et router `/api/*`.

## 9. Conclusion

Le projet demontre une architecture orientee services fonctionnelle sur le poste : 4 services REST independants
avec leur propre base, un service SOAP legacy avec WSDL et faults types, une integration REST -> SOAP reelle,
une compensation de Saga, une gestion d'erreurs homogene, une interface React connectee au backend, une
collection Postman, des tests automatises (56/56) et une integration Eclipse (7 projets Maven, classes `Main`
executables et debogables).
