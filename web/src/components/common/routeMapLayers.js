const googleLayer = (layer) => ({
  attribution: '&copy; Google Maps',
  url: `https://{s}.google.com/vt/lyrs=${layer}&x={x}&y={y}&z={z}`,
  subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
  maxZoom: 20,
});

export const routeMapLayers = {
  roadmap: {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    maxNativeZoom: 19,
    maxZoom: 20,
  },
  satellite: googleLayer('y'),
  terrain: googleLayer('p'),
};
