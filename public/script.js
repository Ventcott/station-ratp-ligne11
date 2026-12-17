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

function creerBarreSortie(texteSortie) {
  var barre = document.createElement('div');
  barre.className = 'sortie-barre';

  var gauche = document.createElement('div');
  gauche.className = 'sortie-gauche';

  // Découpe "1 — Centre Georges-Pompidou" (ou avec un tiret simple entouré d'espaces)
  var morceaux = texteSortie.split('—');
  if (morceaux.length < 2) {
    morceaux = texteSortie.split(' - ');
  }

  if (morceaux.length >= 2) {
    var numero = document.createElement('span');
    numero.className = 'sortie-numero';
    numero.textContent = morceaux[0].trim();

    var icone = document.createElement('span');
    icone.className = 'sortie-icone';
    icone.innerHTML =
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
      '<circle cx="8" cy="5" r="2" fill="currentColor" stroke="none"></circle>' +
      '<line x1="8" y1="7" x2="7" y2="12"></line>' +
      '<line x1="7" y1="9" x2="11" y2="8"></line>' +
      '<line x1="7" y1="12" x2="5" y2="16"></line>' +
      '<line x1="7" y1="12" x2="10" y2="16"></line>' +
      '<polyline points="3,20 8,20 8,16 13,16 13,12 18,12"></polyline>' +
      '</svg>';

    var separateur = document.createElement('span');
    separateur.className = 'sortie-separateur';

    var nom = document.createElement('span');
    nom.className = 'sortie-nom';
    nom.textContent = morceaux[1].trim();

    gauche.appendChild(numero);
    gauche.appendChild(icone);
    gauche.appendChild(separateur);
    gauche.appendChild(nom);
  } else {
    var texteSimple = document.createElement('span');
    texteSimple.className = 'sortie-nom';
    texteSimple.textContent = texteSortie;
    gauche.appendChild(texteSimple);
  }

  var fleche = document.createElement('span');
  fleche.className = 'barre-fleche';
  fleche.setAttribute('aria-hidden', 'true');
  fleche.textContent = '→';

  barre.appendChild(gauche);
  barre.appendChild(fleche);

  return barre;
}

function afficherStation(donnees) {
  var nomEcran = document.getElementById('station-ecran-nom');
  var correspondances = document.getElementById('liste-correspondances');
  var listeBus = document.getElementById('liste-bus');
  var sorties = document.getElementById('liste-sorties');

  if (!nomEcran || !correspondances || !sorties) {
    return;
  }

  nomEcran.textContent = donnees.station || 'Station inconnue';

  // Correspondances métro
  correspondances.innerHTML = '';
  if (donnees.correspondances && donnees.correspondances.length > 0) {
    var badgeM = document.createElement('span');
    badgeM.className = 'badge-mode badge-m';
    badgeM.textContent = 'M';
    correspondances.appendChild(badgeM);

    for (var i = 0; i < donnees.correspondances.length; i++) {
      var ligne = donnees.correspondances[i];
      var pastille = document.createElement('span');
      pastille.className = 'pastille-metro m' + ligne.toLowerCase();
      pastille.textContent = ligne;
      correspondances.appendChild(pastille);
    }
  } else {
    var aucuneCorrespondance = document.createElement('span');
    aucuneCorrespondance.className = 'texte-vide';
    aucuneCorrespondance.textContent = 'Aucune correspondance';
    correspondances.appendChild(aucuneCorrespondance);
  }

  // Bus (affichés seulement si le serveur renvoie un tableau "bus")
  if (listeBus) {
    listeBus.innerHTML = '';
    if (donnees.bus && donnees.bus.length > 0) {
      listeBus.style.display = 'flex';

      var badgeBus = document.createElement('span');
      badgeBus.className = 'badge-mode badge-bus';
      badgeBus.textContent = 'BUS';
      listeBus.appendChild(badgeBus);

      for (var b = 0; b < donnees.bus.length; b++) {
        var numeroBus = donnees.bus[b];
        var pastilleBus = document.createElement('span');
        pastilleBus.className = 'pastille-bus bus-' + numeroBus;
        pastilleBus.textContent = numeroBus;
        listeBus.appendChild(pastilleBus);
      }
    } else {
      listeBus.style.display = 'none';
    }
  }

  // Sorties
  sorties.innerHTML = '';
  if (donnees.sorties && donnees.sorties.length > 0) {
    for (var j = 0; j < donnees.sorties.length; j++) {
      sorties.appendChild(creerBarreSortie(donnees.sorties[j]));
    }
  } else {
    var aucuneSortie = document.createElement('p');
    aucuneSortie.className = 'texte-vide';
    aucuneSortie.textContent = 'Information sorties indisponible';
    sorties.appendChild(aucuneSortie);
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
      afficherStation(donnees);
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
}, 30000);