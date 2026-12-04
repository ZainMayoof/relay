const photos = {
  'Arduino Uno R3': { file: 'arduino-uno-r3.jpg', source: 'Arduino_Uno_-_R3.jpg', author: 'SparkFun' },
  'HC-SR04 Ultrasonic Sensor': { file: 'hc-sr04.jpg', source: 'SparkFun_HC-SR04_Ultrasonic-Sensor_13959-01a.jpg', author: 'SparkFun' },
  'Raspberry Pi Pico': { file: 'raspberry-pi-pico.jpg', source: 'Raspberry_Pi_Pico.jpg', author: 'Misael Reséndiz', shareAlike: true },
  'Arduino Mega 2560': { file: 'arduino-mega2560.png', source: 'Arduino_MEGA2560.png', author: 'Arduino', shareAlike: true },
  'Raspberry Pi 4': { file: 'raspberry-pi-4.jpg', source: 'Raspberry_Pi_4_Computer.jpg', author: 'Libreravi', shareAlike: true }
};
export function EquipmentPhoto({ name }) {
  const photo = photos[name];
  if (!photo) return null;
  return <figure className="equipment-photo"><img src={'/photos/' + photo.file} alt={name + ' — reference photograph'} loading="lazy" width="600" height="600"/><figcaption>Reference photo · <a href={'https://commons.wikimedia.org/wiki/File:' + photo.source} target="_blank" rel="noreferrer">{photo.author}</a> · <a href={'https://creativecommons.org/licenses/' + (photo.shareAlike ? 'by-sa/4.0/' : 'by/2.0/')} target="_blank" rel="noreferrer">{photo.shareAlike ? 'CC BY-SA 4.0' : 'CC BY 2.0'}</a></figcaption></figure>;
}
