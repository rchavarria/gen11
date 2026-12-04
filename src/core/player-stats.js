'use strict';

function toPlayer(raw) {
  return {
    jersey: raw.dorsal,
    msPlayed: raw.milisegundos_jugados,
    starter: raw.quintetotitular,
    freeThrows: { made: raw.canasta1p, attempted: raw.tiro1p },
    twoPointers: { made: raw.canasta2p, attempted: raw.tiro2p },
    threePointers: { made: raw.canasta3p, attempted: raw.tiro3p },
    rebounds: { defensive: raw.rebotedefensivo, offensive: raw.reboteofensivo },
    assists: raw.asistencias,
    turnovers: raw.perdidas,
    steals: raw.recuperaciones,
    blocks: { made: raw.taponescometidos, received: raw.taponesrecibidos },
    fouls: { committed: raw.faltascometidas, received: raw.faltasrecibidas },
    plusMinus: raw.masMenos,
    efficiency: raw.valoracion,
  };
}

module.exports = { toPlayer };
