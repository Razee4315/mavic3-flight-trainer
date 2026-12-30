# Shared lesson titles and locations. Keep the long titles in sync with src/parts/lessons.js.
LESSONS = [  # group, minutes, lessons: (long title, description, short title, one-line summary)
    ('Basics', 10, [
        ('Meet the RC-N1 remote', 'Try both sticks, change flight modes, tilt the camera and test the brake with the motors locked.', 'Meet the remote', 'Try the controls with the motors locked'),
        ('Take off and hover', 'Start the motors, climb into the blue zone, hover for five seconds, then land and stop the motors.', 'Take off and hover', 'Hold your position for five seconds'),
        ('Climb and turn in place', 'Climb to 10 m, turn a full circle each way and land on the home pad.', 'Climb and turn', 'Turn both ways at 10 m'),
        ('Fly forward, backward, and sideways', 'Fly through five rings at 4 m without turning the drone.', 'Fly in four directions', 'Pass through five rings without turning'),
    ]),
    ('Orientation', 12, [
        ('Fly a square without turning', 'Keep the drone facing away from you as you fly the four sides of a 25 m square.', 'Fly a square', 'Keep the nose pointing away from you'),
        ('Fly a square nose first', 'Fly the same square again. At each corner, turn the drone to face the next marker.', 'Square, nose first', 'Turn at each corner'),
        ('Fly with the nose toward you', 'Practise steering from the ground when the drone’s left is your right.', 'Fly facing the pilot', 'Steer with the drone facing you'),
        ('Orbit the water tower', 'Climb to 18 m, then move sideways and turn to keep the tower in view for a full circle.', 'Orbit the water tower', 'Keep the tower in view as you circle it'),
    ]),
    ('Advanced', 15, [
        ('Fly a figure eight', 'Link two loops through seven rings at a height of 5 m.', 'Figure eight', 'Link two loops through seven rings'),
        ('Land on a rooftop', 'Line up with the pad on the clubhouse roof, land, then take off and fly home.', 'Land on a rooftop', 'Touch down on the clubhouse roof'),
        ('Fly without GPS in ATTI mode', 'Counter a 7 m/s crosswind to stay in the first zone, then fly upwind to the second.', 'Fly without GPS', 'Hold position in a crosswind'),
        ('Return to Home (RTH)', 'Start an automatic return, cancel it in flight, then restart it and watch the drone land.', 'Return to Home', 'Cancel and restart an automatic return'),
        ('Photograph the village church', 'Switch to Cine mode, tilt the camera to frame the church and take a photo.', 'Aerial photography', 'Frame the village church in Cine mode'),
    ]),
    ('City', 10, [
        ('Fly along a city street', 'Follow four rings along the avenue while avoiding overhead cables and pedestrians.', 'Fly along a street', 'Watch for cables and pedestrians'),
        ('Follow a moving car', 'Follow the marked car for 20 seconds, matching its pace as it stops and starts.', 'Follow a moving car', 'Match its speed through the lights'),
        ('Inspect a building', 'Face a brick wall and photograph it from three heights while keeping your distance.', 'Inspect a building', 'Photograph a wall from three heights'),
    ]),
]
COUNT = sum(len(l) for _, _, l in LESSONS)
MINUTES = sum(m for _, m, _ in LESSONS)
# Same order as the lessons; names match the drawings in maneuvers.py.
DRAWN = ['remote', 'hover', 'yaw', 'box1', 'box2', 'box3', 'nosein', 'orbit', 'eight', 'roof', 'atti', 'rth', 'cine', 'street', 'follow', 'inspect']
assert COUNT == len(DRAWN)

PLACES = [
    ('valley', 'Alpine airfield', 'Practise hovering over the grass, then circle the water tower.'),
    ('lake', 'Lakeside', 'Follow the shoreline past the pier and watch for the power line.'),
    ('city', 'Downtown', 'Fly between towers and watch for traffic, pedestrians and cables.'),
]
