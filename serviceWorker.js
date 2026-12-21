// Service Worker de autodestrucción.
// La aplicación ya no usa Service Worker; este archivo queda únicamente para
// desregistrar instalaciones antiguas y borrar sus cachés (que podían servir
// versiones desactualizadas de los scripts/datos y dejar la malla en blanco).

self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.map(key => caches.delete(key))))
            .then(() => self.registration.unregister())
            .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
            .then(clients => {
                clients.forEach(client => {
                    if ('navigate' in client) {
                        client.navigate(client.url).catch(() => {});
                    }
                });
            })
            .catch(() => {})
    );
});
