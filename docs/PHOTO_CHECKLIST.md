# Relay component photo checklist

The catalog contains 42 equipment types. Five already have reference photographs; 37 still need pictures.

## Where to add them

Save each picture in `frontend/public/photos/` using the suggested filename below. On GitHub, open that folder and choose **Add file → Upload files**. For a local checkout, use the same folder inside `relay`.

Uploading alone does not connect a new picture to a card. Add its exact equipment name and filename to the `photos` mapping in `frontend/src/photos.jsx`, or send the pictures and this checklist back for integration. The mapping also supplies the author, source and license to the footer's **Photo credits** page. Keep source and license details in `frontend/public/photos/ATTRIBUTION.md`. Do not add placeholder mappings before the corresponding image exists.

Use your own photos of the actual equipment when possible. For downloaded pictures, include the original source link, photographer and reuse license. Do not use AI images. JPG, PNG or WebP works; if you use PNG/WebP, change the suggested extension and mapping to match. A clear image around 800–1200 pixels wide is enough; photograph the full component on a simple background.

Generic catalog names such as DC Motor, USB Power Bank and Raspberry Pi Camera Module need a photograph of your actual model. A picture of a different version may misrepresent its connectors or specifications.

## Already included — no new picture needed

| Equipment | Existing file |
| --- | --- |
| Arduino Uno R3 | `arduino-uno-r3.jpg` |
| Arduino Mega 2560 | `arduino-mega2560.png` |
| Raspberry Pi Pico | `raspberry-pi-pico.jpg` |
| Raspberry Pi 4 | `raspberry-pi-4.jpg` |
| HC-SR04 Ultrasonic Sensor | `hc-sr04.jpg` |

## Pictures still needed

| Equipment | Suggested filename in `frontend/public/photos/` |
| --- | --- |
| Arduino Nano | `arduino-nano.jpg` |
| ESP32 DevKit | `esp32-devkit.jpg` |
| DHT22 Temperature & Humidity Sensor | `dht22-temperature-humidity-sensor.jpg` |
| BMP280 Pressure Sensor | `bmp280-pressure-sensor.jpg` |
| HC-SR501 Motion Sensor | `hc-sr501-motion-sensor.jpg` |
| MPU6050 Accelerometer/Gyroscope | `mpu6050-accelerometer-gyroscope.jpg` |
| ESP32-CAM Module | `esp32-cam-module.jpg` |
| Raspberry Pi Camera Module | `raspberry-pi-camera-module.jpg` |
| SG90 Servo Motor | `sg90-servo-motor.jpg` |
| DC Motor | `dc-motor.jpg` |
| 28BYJ-48 Stepper Motor | `28byj-48-stepper-motor.jpg` |
| L298N Motor Driver | `l298n-motor-driver.jpg` |
| ULN2003 Stepper Motor Driver | `uln2003-stepper-motor-driver.jpg` |
| TB6612FNG Motor Driver | `tb6612fng-motor-driver.jpg` |
| 5V Relay Module | `5v-relay-module.jpg` |
| 16×2 I2C LCD Display | `16x2-i2c-lcd-display.jpg` |
| 0.96-inch OLED Display | `0-96-inch-oled-display.jpg` |
| RFID RC522 Module | `rfid-rc522-module.jpg` |
| Bluetooth HC-05 Module | `bluetooth-hc-05-module.jpg` |
| LoRa SX1278 Module | `lora-sx1278-module.jpg` |
| 4×4 Matrix Keypad | `4x4-matrix-keypad.jpg` |
| Push Button Kit | `push-button-kit.jpg` |
| LED Kit | `led-kit.jpg` |
| RGB LED Module | `rgb-led-module.jpg` |
| 830-Point Breadboard | `830-point-breadboard.jpg` |
| Mini Breadboard | `mini-breadboard.jpg` |
| Jumper Wire Pack — Mixed | `jumper-wire-pack-mixed.jpg` |
| Jumper Wire Pack — Male-Male (M-M) | `jumper-wire-pack-male-male-m-m.jpg` |
| Jumper Wire Pack — Female-Female (F-F) | `jumper-wire-pack-female-female-f-f.jpg` |
| Jumper Wire Pack — Male-Female (M-F) | `jumper-wire-pack-male-female-m-f.jpg` |
| USB A-to-B Cable | `usb-a-to-b-cable.jpg` |
| Resistor Kit | `resistor-kit.jpg` |
| 9V Battery Holder | `9v-battery-holder.jpg` |
| MB102 Breadboard Power Supply | `mb102-breadboard-power-supply.jpg` |
| 5V DC Power Adapter | `5v-dc-power-adapter.jpg` |
| LM2596 DC-DC Buck Converter | `lm2596-dc-dc-buck-converter.jpg` |
| USB Power Bank | `usb-power-bank.jpg` |
