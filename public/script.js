// Ce fichier relie la page HTML au serveur Express.
// Le serveur appelle PRIM et nous renvoie les données utiles.

var selectStation = document.getElementById('station');
var nomStation = document.getElementById('nom-station');
var message = document.getElementById('message');

function afficherHeure(timestamp) {
  if (!timestamp) return 'Pas d’heure';
  return new Date(timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function afficherDeuxTrains(prefixe, trains) {
  var premier = trains[0];
  var deuxieme = trains[1];
  var premierElement = document.getElementById(prefixe + '-prochain');
  var suivantElement = document.getElementById(prefixe + '-suivant');

  if (!premier) {
    premierElement.textContent = '--';
    document.getElementById(prefixe + '-heure-1').textContent = 'Aucun passage';
  } else {
    premierElement.innerHTML = premier.minutes + ' <small>min</small>';
    document.getElementById(prefixe + '-heure-1').textContent = afficherHeure(premier.timestamp);
  }

  if (!deuxieme) {
    suivantElement.textContent = '--';
    document.getElementById(prefixe + '-heure-2').textContent = 'Aucun passage';
  } else {
    suivantElement.innerHTML = deuxieme.minutes + ' <small>min</small>';
    document.getElementById(prefixe + '-heure-2').textContent = afficherHeure(deuxieme.timestamp);
  }
}

function chargerStations() {
  return fetch('/api/stations')
    .then(function (reponse) {
      if (!reponse.ok) throw new Error('Impossible de charger les stations');
      return reponse.json();
    })
    .then(function (stations) {
      selectStation.innerHTML = '';
      for (var identifiant in stations) {
        var option = document.createElement('option');
        option.value = identifiant;
        option.textContent = stations[identifiant].nom;
        selectStation.appendChild(option);
      }
      selectStation.value = 'hotel-de-ville';
    });
}

function chargerPassages() {
  var station = selectStation.value;
  if (!station || station === 'Chargement...') return;

  fetch('/api/passages?station=' + encodeURIComponent(station))
    .then(function (reponse) {
      if (!reponse.ok) throw new Error('Impossible de charger les passages');
      return reponse.json();
    })
    .then(function (donnees) {
      nomStation.textContent = donnees.station;
      afficherDeuxTrains('chatelet', donnees.directionChatelet || []);
      afficherDeuxTrains('rosny', donnees.directionRosny || []);
      document.getElementById('etat').textContent = 'Temps réel';
      document.getElementById('etat-2').textContent = 'Temps réel';
      message.textContent = 'Données mises à jour il y a quelques secondes';
    })
    .catch(function (erreur) {
      console.log(erreur);
      document.getElementById('etat').textContent = 'Indisponible';
      document.getElementById('etat-2').textContent = 'Indisponible';
      message.textContent = 'Données temporairement indisponibles';
    });
}

function chargerTrafic() {
  fetch('/api/trafic')
    .then(function (reponse) {
      if (!reponse.ok) throw new Error('Impossible de charger le trafic');
      return reponse.json();
    })
    .then(function (donnees) {
      var titre = document.getElementById('trafic-titre');
      var messageTrafic = document.getElementById('message-trafic');

      if (donnees.perturbe && donnees.perturbations.length > 0) {
        titre.textContent = 'Trafic perturbé';
        messageTrafic.textContent = donnees.perturbations.join(' - ');
        messageTrafic.className = 'message-trafic perturbe';
      } else {
        titre.textContent = 'Trafic normal';
        messageTrafic.textContent = 'Aucune perturbation signalée sur la ligne 11.';
        messageTrafic.className = 'message-trafic normal';
      }
    })
    .catch(function () {
      document.getElementById('trafic-titre').textContent = 'Trafic indisponible';
      document.getElementById('message-trafic').textContent = 'Impossible de vérifier les perturbations.';
    });
}

function afficherHorloge() {
  document.getElementById('horloge').textContent = new Date().toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

selectStation.addEventListener('change', chargerPassages);
chargerStations().then(chargerPassages).catch(function () {
  message.textContent = 'Impossible de charger la liste des stations';
});
chargerTrafic();
afficherHorloge();

setInterval(function () {
  afficherHorloge();
  chargerPassages();
  chargerTrafic();
}, 15000);
