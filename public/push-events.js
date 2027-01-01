self.addEventListener("push", (event) => {
  const family = event.data?.text() === "family";
  const hi = self.navigator.language?.startsWith("hi");
  event.waitUntil(
    self.registration.showNotification("CartZippi", {
      body: family
        ? hi
          ? "परिवार से नया संदेश"
          : "New private family message"
        : hi
          ? "संभावित ऑफ़र मिला। कीमत और पैक जाँचें।"
          : "Possible price drop. Check today's listing and pack size.",
      icon: "/icon-192.png",
      tag: family ? "family" : "price",
      data: family ? "family" : "alerts",
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destination =
    event.notification.data === "family" ? "family" : "alerts";
  event.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const tab = tabs.find(
        (t) => new URL(t.url).origin === self.location.origin,
      );
      if (tab) {
        await tab.focus();
        tab.postMessage({ cartzippiOpen: destination });
        return;
      }
      await self.clients.openWindow("/?open=" + destination);
    })(),
  );
});
