// Service worker do Lumi CRM: mostra o aviso de mensagem nova mesmo com o CRM fechado
// e, ao clicar, abre (ou traz para frente) a conversa do cliente.
self.addEventListener("push", (evento) => {
  let aviso = {};
  try {
    aviso = evento.data ? evento.data.json() : {};
  } catch {
    aviso = { corpo: evento.data ? evento.data.text() : "" };
  }
  evento.waitUntil(
    self.registration.showNotification(aviso.titulo || "Nova mensagem de lead", {
      body: aviso.corpo || "",
      tag: aviso.tag || "lumi-crm", // o mesmo cliente não empilha vários avisos
      renotify: true, // mas toca e vibra de novo a cada mensagem nova dele
      vibrate: [200, 100, 200],
      icon: "/icon.svg",
      badge: "/icon.svg",
      data: { url: aviso.url || "/conversas" },
    }),
  );
});

self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  const destino = new URL(evento.notification.data?.url || "/conversas", self.location.origin).href;
  evento.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((janelas) => {
      const aberta = janelas.find((j) => j.url.startsWith(self.location.origin));
      if (aberta) return aberta.navigate(destino).then((j) => (j || aberta).focus());
      return self.clients.openWindow(destino);
    }),
  );
});
