# Things more than one page says. Lesson names here must match the simulator (src/parts/lessons.js).
# In an answer, {base} is the site's address and {size} the size of the offline file.
LESSONS = [  # group, minutes, lessons: (long title, what it teaches), (short title, one line) for the home page
    ('Basics', 10, [
        ('Meet your RC-N1 remote', 'Explore every stick, mode switch and camera button on the 3D controller while the propellers stay safely locked.', 'Meet the remote', 'Every stick and button, with the propellers locked'),
        ('First takeoff and steady hover', 'Lift off with Auto Takeoff or the two-stick start command, let GPS hold a steady hover, and touch down gently.', 'First takeoff', 'Up, hold still, and down again'),
        ('Climb and turn', 'Climb smoothly to 10 m, turn a full circle each way on the spot, and land on the home pad.', 'Climb and turn', 'Up to 10 m, one full turn each way'),
        ('Fly forward, back and sideways', 'Glide through five floating gates with the right stick: forward and back is pitch, left and right is roll.', 'Move in every direction', 'Five gates, forward, back and sideways'),
    ]),
    ('Orientation', 12, [
        ('Square pattern, facing away', 'Fly to all four corners of a 25 m square with the tail towards you, so left stays left and right stays right.', 'Square, facing away', 'A 25 m square with the tail towards you'),
        ('Nose-forward circuit', 'Fly the 25 m square again, turning at each corner so the camera always faces the way you travel.', 'Square, nose first', 'The same square, turning at every corner'),
        ('Facing you, with the controls reversed', 'Hover and steer while the drone points towards you, until the mirrored left and right feel calm.', 'Facing you', 'Left and right swap over. Get used to it here'),
        ('Orbit the water tower', 'Slide sideways and turn gently at the same time to circle a landmark and keep it in the middle of the picture.', 'Circle the water tower', 'Slide and turn together'),
    ]),
    ('Advanced', 15, [
        ('Figure-eight course', 'Fly seven gates along a figure eight with smooth, continuous turns.', 'Figure eight', 'Seven gates in one smooth line'),
        ('Rooftop precision landing', 'Climb above the clubhouse roof, line up with the downward camera, land on the rooftop pad and fly back home.', 'Land on a roof', 'Line up with the downward camera'),
        ('Wind without GPS (ATTI mode)', 'Lose position hold in a 7 m/s crosswind and lean against the breeze by hand to stay in place.', 'No GPS, side wind', 'Hold your spot by hand in a 7 m/s wind'),
        ('Return to Home', 'Fly across the field, start the automatic Return to Home, practise cancelling it, then let the drone land itself.', 'Return to Home', 'Start it, cancel it, then let it land'),
        ('Cinematic gimbal and zoom shot', 'Switch to the gentle Cine mode, tilt the gimbal, frame the church with the 1x to 28x zoom and take the picture.', 'A film shot', 'Slow mode, gimbal and zoom'),
    ]),
    ('City', 10, [
        ('Fly a street between towers', 'Follow the middle of a busy avenue, duck under a cable your sensors cannot see, and keep clear of people.', 'Down a city street', 'Under a cable the sensors cannot see'),
        ('Follow a moving car', 'Track a car along the avenue at a steady distance, stopping when it stops at the lights.', 'Follow a car', 'Stop when it stops'),
        ('Inspect a building', 'Hold a safe distance from a wall and photograph it at three heights, like a survey pilot.', 'Inspect a building', 'Three photos at three heights'),
    ]),
]
COUNT = sum(len(l) for _, _, l in LESSONS)
MINUTES = sum(m for _, m, _ in LESSONS)
# Same order as the lessons; names match the drawings in maneuvers.py.
DRAWN = ['remote', 'hover', 'yaw', 'box1', 'box2', 'box3', 'nosein', 'orbit', 'eight', 'roof', 'atti', 'rth', 'cine', 'street', 'follow', 'inspect']
assert COUNT == len(DRAWN)

PLACES = [  # key in the simulator, name, line, height and distance shown in the flight bar while the place is on screen
    ('valley', 'Alpine airfield', 'Open grass, a village and mountains. The easiest place to start.', 12, 38),
    ('lake', 'Lakeside', 'Water looks like nothing to the sensors. Fly this one with your eyes.', 3, 52),
    ('city', 'Downtown', 'Cables over the street, cars that stop at red lights, and gaps between towers.', 38, 64),
]

FAQ = [
    ("I've never flown a drone before. Where do I start?",
     'Press Start flying. The simulator opens with plain labels (height, distance, speed) and a coach that shows which key or stick to move. Hold T, or hold the Takeoff button on screen, to lift off. If you let go of everything, the drone brakes and hovers where it is.'),
    ('Is the Mavic 3 Flight Trainer free?', 'Yes. It runs in your browser with no account and nothing to install, and the source is on GitHub.'),
    ('Can I download it and fly offline?', 'Yes. The download is one HTML file of about {size} that holds the whole simulator. Open it in Chrome, Edge, Firefox or Safari and it works without an internet connection. <a href="{base}download/">The download page</a> has the steps.'),
    ('Do I need a physical controller?', 'No. The keyboard and mouse work right away, and phones and tablets show two sticks on the screen. Xbox and PlayStation gamepads work at once. RC transmitters with a USB joystick mode work after you pick the axes under Controls in the menu. A DJI RC-N1 does not act as a USB joystick on its own: <a href="{base}rc-n1-simulator/">here is how to connect one</a>.'),
    ('Which stick mode should I use?', 'Keep Mode 2, which is already selected. It is the DJI default: the left stick climbs and turns, the right stick flies forward, back and sideways. Pick Mode 1 or Mode 3 only if you already fly a remote set up that way.'),
    ('How realistic is the flight behaviour?', "It is based on DJI's published Mavic 3 specifications: the Cine, Normal and Sport speeds (5, 15 and 21 m/s) and tilt limits (25°, 30° and 35°), braking to a hover, drift without GPS, obstacle sensing that misses thin wires and water, Return to Home, battery use and the 1x to 28x zoom. It is a training aid, not an aerodynamic study."),
    ('Can it replace real flight practice?', 'No. Use it to build stick confidence, nose-in orientation and emergency habits. Then practise with the real aircraft in a wide open place, with the DJI manual read and your local rules followed.'),
    ('Does it work on a phone or tablet?', 'Yes, in modern mobile browsers including Chrome and Safari, with two touch sticks on the screen.'),
    ('Is it an FPV simulator?', 'No. It behaves like a GPS camera drone: let go of the sticks and it stops and hovers.'),
    ('Does DJI have a simulator of its own?', 'Yes, a phone app called DJI Simulator. It needs an RC-N2 or RC-N3 remote and does not list the Mavic 3. DJI ended its older Windows simulator in June 2024. <a href="{base}dji-flight-simulator-alternative/">Compare what is left</a>.'),
    ('Is this an official DJI product?', 'No. It is an independent final year project. It is not affiliated with, sponsored or endorsed by DJI.'),
]
