export const photos = {
  'Arduino Uno R3': { file: 'arduino-uno-r3.jpg', source: 'Arduino_Uno_-_R3.jpg', author: 'SparkFun' },
  'HC-SR04 Ultrasonic Sensor': { file: 'hc-sr04.jpg', source: 'SparkFun_HC-SR04_Ultrasonic-Sensor_13959-01a.jpg', author: 'SparkFun' },
  'Raspberry Pi Pico': { file: 'raspberry-pi-pico.jpg', source: 'Raspberry_Pi_Pico.jpg', author: 'Misael Reséndiz', shareAlike: true },
  'Arduino Mega 2560': { file: 'arduino-mega2560.png', source: 'Arduino_MEGA2560.png', author: 'Arduino', shareAlike: true },
  'Raspberry Pi 4': { file: 'raspberry-pi-4.jpg', source: 'Raspberry_Pi_4_Computer.jpg', author: 'Libreravi', shareAlike: true },
  "Arduino Nano": { file: "arduino-nano.png" },
  "ESP32 DevKit": { file: "esp32-devkit.png" },
  "DHT22 Temperature \u0026 Humidity Sensor": { file: "dht22-temperature-humidity-sensor.png" },
  "BMP280 Pressure Sensor": { file: "bmp280-pressure-sensor.png" },
  "MPU6050 Accelerometer/Gyroscope": { file: "mpu6050-accelerometer-gyroscope.png" },
  "ESP32-CAM Module": { file: "esp32-cam-module.png" },
  "Raspberry Pi Camera Module": { file: "raspberry-pi-camera-module.png" },
  "SG90 Servo Motor": { file: "sg90-servo-motor.png" },
  "DC Motor": { file: "dc-motor.png" },
  "28BYJ-48 Stepper Motor": { file: "28byj-48-stepper-motor.png" },
  "L298N Motor Driver": { file: "l298n-motor-driver.png" },
  "ULN2003 Stepper Motor Driver": { file: "uln2003-stepper-motor-driver.png" },
  "TB6612FNG Motor Driver": { file: "tb6612fng-motor-driver.png" },
  "5V Relay Module": { file: "5v-relay-module.png" },
  "16×2 I2C LCD Display": { file: "16x2-i2c-lcd-display.png" },
  "0.96-inch OLED Display": { file: "0-96-inch-oled-display.png" },
  "RFID RC522 Module": { file: "rfid-rc522-module.png" },
  "Bluetooth HC-05 Module": { file: "bluetooth-hc-05-module.png" },
  "LoRa SX1278 Module": { file: "lora-sx1278-module.png" },
  "4×4 Matrix Keypad": { file: "4x4-matrix-keypad.png" },
  "Push Button Kit": { file: "push-button-kit.png" },
  "LED Kit": { file: "led-kit.png" },
  "RGB LED Module": { file: "rgb-led-module.png" },
  "830-Point Breadboard": { file: "830-point-breadboard.png" },
  "Mini Breadboard": { file: "mini-breadboard.png" },
  "Jumper Wire Pack — Mixed": { file: "jumper-wire-pack-mixed.png" },
  "Jumper Wire Pack — Male-Male (M-M)": { file: "jumper-wire-pack-male-male-m-m.png" },
  "Jumper Wire Pack — Female-Female (F-F)": { file: "jumper-wire-pack-female-female-f-f.png" },
  "Jumper Wire Pack — Male-Female (M-F)": { file: "jumper-wire-pack-male-female-m-f.png" },
  "USB A-to-B Cable": { file: "usb-a-to-b-cable.png" },
  "Resistor Kit": { file: "resistor-kit.png" },
  "9V Battery Holder": { file: "9v-battery-holder.png" },
  "MB102 Breadboard Power Supply": { file: "mb102-breadboard-power-supply.png" },
  "5V DC Power Adapter": { file: "5v-dc-power-adapter.png" },
  "LM2596 DC-DC Buck Converter": { file: "lm2596-dc-dc-buck-converter.png" },
  "USB Power Bank": { file: "usb-power-bank.png" },
  "HC-SR501 Motion Sensor": { file: "hc-sr501-motion-sensor.png" }

};
export function EquipmentPhoto({ name }) {
  const photo = photos[name];
  if (!photo) return null;
  return <figure className="equipment-photo"><img src={'/photos/' + photo.file} alt={name + ' — reference photograph'} loading="lazy" width="600" height="600"/></figure>;
}

export function PhotoCredits() {
  return <><h1>Photo credits</h1><p>These reference photographs show component models, not DLAB-owned units. Original files are unchanged and scaled to fit the interface.</p><div className="table-wrap"><table><thead><tr><th>Equipment</th><th>Photographer and source</th><th>License</th></tr></thead><tbody>{Object.entries(photos).map(([name, photo]) => <tr key={name}><td>{name}</td><td>{photo.source ? <a href={'https://commons.wikimedia.org/wiki/File:' + photo.source} target="_blank" rel="noreferrer">{photo.author}</a> : 'User-provided image; source unspecified'}</td><td>{photo.source ? <a href={'https://creativecommons.org/licenses/' + (photo.shareAlike ? 'by-sa/4.0/' : 'by/2.0/')} target="_blank" rel="noreferrer">{photo.shareAlike ? 'CC BY-SA 4.0' : 'CC BY 2.0'}</a> : 'Unspecified'}</td></tr>)}</tbody></table></div><p className="help">The Raspberry Pi 4 reference image shows a Model B 4GB unit; it does not establish the memory capacity of DLAB inventory.</p></>;
}
