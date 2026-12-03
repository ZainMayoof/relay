const photos = {
  'Arduino Uno R3': { file: 'arduino-uno-r3.jpg', source: 'Arduino_Uno_-_R3.jpg' },
  'HC-SR04 Ultrasonic Sensor': { file: 'hc-sr04.jpg', source: 'SparkFun_HC-SR04_Ultrasonic-Sensor_13959-01a.jpg' }
};
export function EquipmentPhoto({ name }) {
  const photo = photos[name];
  if (!photo) return null;
  return <figure className="equipment-photo"><img src={'/photos/' + photo.file} alt={name + ' — reference photograph'} loading="lazy" width="600" height="600"/><figcaption>Reference photo · <a href={'https://commons.wikimedia.org/wiki/File:' + photo.source} target="_blank" rel="noreferrer">SparkFun</a> · <a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noreferrer">CC BY 2.0</a></figcaption></figure>;
}
