const pad = (n) => String(n).padStart(2, "0");

const toICSDate = (dateInput) => {
  const d = new Date(dateInput);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
};

const escapeICS = (value) =>
  String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");

export const buildICS = (event) => {
  const start = event.startDate || event.registrationDeadline || new Date();
  const end = event.endDate || new Date(new Date(start).getTime() + 60 * 60 * 1000);
  const uid = `${event._id || Date.now()}@felicity-ems`;
  const now = toICSDate(new Date());

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Felicity EMS//Event Calendar//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${now}`,
    `DTSTART:${toICSDate(start)}`,
    `DTEND:${toICSDate(end)}`,
    `SUMMARY:${escapeICS(event.name || "Felicity Event")}`,
    `DESCRIPTION:${escapeICS(event.description || "")}`,
    `LOCATION:${escapeICS(event.organizer?.organizerName || "Felicity")}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");
};

export const downloadICS = (event) => {
  const ics = buildICS(event);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${(event.name || "event").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const getGoogleCalendarLink = (event) => {
  const start = toICSDate(event.startDate || event.registrationDeadline || new Date());
  const end = toICSDate(event.endDate || new Date(new Date(event.startDate || new Date()).getTime() + 60 * 60 * 1000));
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.name || "Felicity Event",
    details: event.description || "",
    dates: `${start}/${end}`,
    location: event.organizer?.organizerName || "Felicity"
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

export const getOutlookCalendarLink = (event) => {
  const start = new Date(event.startDate || event.registrationDeadline || new Date()).toISOString();
  const end = new Date(event.endDate || new Date(new Date(event.startDate || new Date()).getTime() + 60 * 60 * 1000)).toISOString();
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: event.name || "Felicity Event",
    body: event.description || "",
    startdt: start,
    enddt: end,
    location: event.organizer?.organizerName || "Felicity"
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
};
