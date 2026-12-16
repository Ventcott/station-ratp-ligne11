const express = require('express');
require('dotenv').config();
const stations = require('./stations.json');

const app = express();
const PORT = process.env.PORT || 3000;
const LIGNE_11 = 'STIF:Line::C01381:';

// Permet d'afficher les pages HTML, CSS et JS placées dans le dossier "public"
app.use(express.static('public'));

// Petite mémoire de 15 secondes pour économiser le quota de 1 000 requêtes par jour
const cache = {};

async function demanderAPrim(url) {
  const maintenant = Date.now();

  if (cache[url] && (maintenant - cache[url].heure < 15000)) {
    return cache[url].donnees;
  }

  const reponse = await fetch(url, {
    headers: { apikey: process.env.PRIM_API_KEY }
  });

  // Si PRIM refuse l'accès ou renvoie une erreur, on l'affiche dans le terminal sans faire planter le serveur
  if (!reponse.ok) {
    console.log('PRIM a répondu avec le code :', reponse.status, 'sur', url);
    return null;
  }

  const donnees = await reponse.json();

  cache[url] = {
    heure: maintenant,
    donnees: donnees
  };

  return donnees;
}

// Fonction qui récupère et trie les prochains trains d'un quai
async function lireQuai(idQuai) {
  const url = 'https://prim.iledefrance-mobilites.fr/marketplace/stop-monitoring?MonitoringRef=' + idQuai;
  const data = await demanderAPrim(url);

  if (!data ||!data.Siri || !data.Siri.ServiceDelivery.StopMonitoringDelivery[0]) {
    return [];
  }

  const livraison = data.Siri.ServiceDelivery.StopMonitoringDelivery[0];
  const visites = livraison.MonitoredStopVisit || [];

  const listeTrains = [];
  const maintenant = Date.now();

  for (let i = 0; i < visites.length; i++) {
    const trajet = visites[i].MonitoredVehicleJourney;
    const appel = trajet.MonitoredCall;

    const direction = trajet.DestinationName[0].value;
    const heurePassage = appel.ExpectedDepartureTime || appel.ExpectedArrivalTime;

    if (!heurePassage) {
      continue;
    }

    // Calcul du temps d'attente en minutes
    const timestamp = new Date(heurePassage).getTime();
    const differenceMs = timestamp - maintenant;
    let minutes = Math.round(differenceMs / 60000);

    if (minutes < 0) {
      minutes = 0;
    }

    // On ignore les trains déjà partis depuis plus de 30 secondes
    if (differenceMs > -30000) {
      listeTrains.push({
        direction: direction,
        minutes: minutes,
        aQuai: appel.VehicleAtStop,
        timestamp: timestamp
      });
    }
  }

  // On trie les trains du plus proche au plus lointain
  listeTrains.sort(function (trainA, trainB) {
    return trainA.timestamp - trainB.timestamp;
  });

  return listeTrains;
}

// Route 1 : renvoie la liste des stations enregistrées
app.get('/api/stations', function (req, res) {
  res.json(stations);
});

// Route 2 : renvoie les prochains trains des 2 quais d'une station
app.get('/api/passages', async function (req, res) {
  const nomStation = req.query.station || 'hotel-de-ville';
  const station = stations[nomStation];

  if (!station) {
    return res.status(404).json({ erreur: 'Station inconnue' });
  }

  try {
    const trainsChatelet = await lireQuai(station.quaiChatelet);
    const trainsRosny = await lireQuai(station.quaiRosny);

    res.json({
      station: station.nom,
      correspondances: station.correspondances,
      sorties: station.sorties,
      directionChatelet: trainsChatelet,
      directionRosny: trainsRosny
    });
  } catch (erreur) {
    console.log('Erreur passages :', erreur);
    res.status(500).json({ erreur: 'Impossible de charger les horaires' });
  }
});

// Route 3 : renvoie les perturbations de la ligne 11
app.get('/api/trafic', async function (req, res) {
  try {
    const url = 'https://prim.iledefrance-mobilites.fr/marketplace/general-message?LineRef=STIF%3ALine%3A%3AC01381%3A';
    const data = await demanderAPrim(url);

    // Si PRIM n'a rien renvoyé (ou si l'API trafic n'est pas activée), on renvoie un trafic normal par défaut
    if (!data || !data.Siri || !data.Siri.ServiceDelivery || !data.Siri.ServiceDelivery.GeneralMessageDelivery) {
      return res.json({ perturbe: false, perturbations: [] });
    }

    const livraison = data.Siri.ServiceDelivery.GeneralMessageDelivery[0];
    if (!livraison || !livraison.InfoMessage) {
      return res.json({ perturbe: false, perturbations: [] });
    }

    const messages = livraison.InfoMessage;
    const perturbations = [];

    for (let i = 0; i < messages.length; i++) {
      const contenu = messages[i].Content;

      if (contenu && contenu.Message && contenu.Message[0]) {
        const msgTexte = contenu.Message[0].MessageText;

        if (Array.isArray(msgTexte) && msgTexte[0] && msgTexte[0].value) {
          perturbations.push(msgTexte[0].value);
        } else if (msgTexte && msgTexte.value) {
          perturbations.push(msgTexte.value);
        }
      }
    }

    res.json({
      perturbe: perturbations.length > 0,
      perturbations: perturbations
    });
  } catch (erreur) {
    console.log('Erreur trafic :', erreur);
    res.json({ perturbe: false, perturbations: [] });
  }
});

app.listen(PORT, function () {
  console.log('Serveur démarré sur http://localhost:' + PORT);
});