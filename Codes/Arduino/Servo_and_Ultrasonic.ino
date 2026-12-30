#include <Servo.h>

Servo servo;

const int trigPin = 3;
const int echoPin = 2;
const int servoPin = 8;

int pos = 0;
int stepDir = 5;

unsigned long lastServoMove = 0;
unsigned long lastSensorRead = 0;

const unsigned long servoInterval = 100;
const unsigned long sensorInterval = 300;

void setup() {
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  servo.attach(servoPin);
  Serial.begin(9600);
}

void loop() {
  unsigned long now = millis();

  if(now - lastServoMove >= servoInterval){
    lastServoMove = now;
    servo.write(pos);
    pos+=stepDir;

    if(pos>=180){
      stepDir = -5;
    } else if(pos<=0){
      stepDir = +5;
    }
  }

  if(now - lastSensorRead >= sensorInterval){
    lastSensorRead = now;

    digitalWrite(trigPin, LOW);
    delayMicroseconds(2);
    digitalWrite(trigPin, HIGH);
    delayMicroseconds(10);
    digitalWrite(trigPin, LOW);

    long duration = pulseIn(echoPin, HIGH, 30000);
    if (duration == 0) {
      Serial.println("No object detected!");
    } else {
      float distance = (duration * 0.0343) / 2.0;
      Serial.println(distance);
    }
  }
}
