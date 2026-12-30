# Arduino-ultrasonic-radar

A real-time radar scanner built with an Arduino Uno R3, an ultrasonic sensor, and a servo motor, paired with a green radar web interface built in HTML and JavaScript. A red LED, green LED, and buzzer provide physical proximity alerts based on measured distance.

## Parts Used

* **Arduino Uno R3**
* **Ultrasonic Sensor** (TRIG on pin 3, ECHO on pin 2)
* **Servo Motor** (signal on pin 8)
* **Red LED** (pin 9)
* **Green LED** (pin 10)
* **Buzzer** (pin 4)
* **2x 220 kΩ Resistors** (for the LEDs)
* **Breadboard** and **Jumper Wires**
* **HTML & JavaScript** web radar display

## Behavior

* **Servo Sweep:** Sweeps smoothly from `0°` to `180°` and back in `5°` steps using non-blocking timing (`100 ms` interval).
* **Distance Measurement:** Reads ultrasonic echo duration every `300 ms` and prints `angle,distance.` over Serial at `9600` baud.
* **Proximity Alerts:**
  * **Close target (distance ≤ 30 cm):** Pulses the red LED and buzzer while turning off the green LED.
  * **Clear / farther range (distance ≥ 11 cm outside close-alert pulses):** Keeps the green LED on with the red LED and buzzer off.
* **Web Radar Display:** Visualizes sweep angle and detected distance on a green radar screen via HTML and JavaScript.

## How to Run

1. Open the Arduino sketch in `Codes/Arduino/` in the Arduino IDE.
2. Select **Arduino Uno** and your serial port, then click **Upload**.
3. Open the web interface files in `Codes/VSCodes/` (`index.html` and `Radar.js`) in VS Code and run/open the page to view the green radar display.

## Known Issues & Problems Faced with Solution

* **Problem:** The ultrasonic sensor would only take one reading and the servo motor would not move smoothly when blocking delays or tangled loop timing got in the way.
* **Solution:** Replaced blocking delays for movement and sensing loops with `millis()` timers (`lastServoMove` and `lastSensorMove`) so the servo and ultrasonic sensor run on independent intervals without freezing each other.
