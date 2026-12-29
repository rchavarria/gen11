export default function FbmStandingsLink({ groupId, lastRound }) {
  return (
    <a
      href={`https://fbm.es/informes.aspx?delegacion=1&grupo=${groupId}&informe=resultados-clasificacion-proxima&ultima_jornada=${lastRound}&proxima_jornada=-1`}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span aria-hidden="true">📊</span> Clasificación <span className="competitions__fbm-suffix">FBM</span>{' '}
      <span aria-hidden="true">↗</span>
    </a>
  );
}
