export default function FbmCalendarLink({ groupId }) {
  return (
    <a
      href={`https://fbm.es/informes.aspx?delegacion=1&grupo=${groupId}&informe=calendario`}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span aria-hidden="true">📅</span> Calendario <span aria-hidden="true">↗</span>
    </a>
  );
}
