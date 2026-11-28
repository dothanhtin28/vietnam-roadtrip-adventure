"""Bake the hiker's foot contacts and authored timing curves with Blender."""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Euler, Quaternion, Vector

TAU = math.tau
CYCLE_DISTANCE = 1.54
STANCE = .62
UP = Vector((0, 1, 0))
FORWARD = Vector((0, 0, 1))
RIG_DATA = json.loads(Path(sys.argv[-2]).read_text())
JOINTS = RIG_DATA["joints"]
ORIGINS = {joint["name"]: Vector(joint["origin"]) for joint in JOINTS}
AXES = {joint["name"]: Vector(joint["axis"]) for joint in JOINTS if joint["axis"]}
SIDES = ["Left", "Right"]


def smooth(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def rotation(x=0, y=0, z=0):
    return Euler((x, y, z), "XYZ").to_quaternion()


def curve(action, name, keys, cyclic=False):
    channel = action.fcurves.new(data_path=f'["{name}"]')
    for time, value in keys:
        key = channel.keyframe_points.insert(time, value)
        key.interpolation = "BEZIER"
        key.handle_left_type = key.handle_right_type = "AUTO_CLAMPED"
    if cyclic:
        channel.modifiers.new("CYCLES")
    channel.update()
    return channel


def chain(root, target, upper, lower, pole):
    vector = target - root
    direction = vector.normalized()
    length = max(abs(upper - lower) + .001, min(upper + lower - .001, vector.length))
    along = (upper * upper - lower * lower + length * length) / (2 * length)
    bend = (pole - direction * direction.dot(pole)).normalized()
    hinge = root + direction * along + bend * math.sqrt(max(0, upper * upper - along * along))
    return hinge, root + direction * length


def foot_length(side):
    return ((ORIGINS[side + "Shin"] - ORIGINS[side + "Thigh"]).length,
            (ORIGINS[side + "Foot"] - ORIGINS[side + "Shin"]).length)


bpy.ops.wm.read_factory_settings(use_empty=True)
armature = bpy.data.armatures.new("Trail Hiker")
rig = bpy.data.objects.new("Trail Hiker", armature)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for joint in JOINTS:
    bone = armature.edit_bones.new(joint["name"])
    bone.head = ORIGINS[joint["name"]]
    # The mesh GLB uses aligned bind transforms. Keep those axes when baking.
    bone.tail = bone.head + UP * .12
    if joint["parent"]:
        bone.parent = armature.edit_bones[joint["parent"]]
bpy.ops.object.mode_set(mode="OBJECT")
bind_positions = {joint["name"]: ORIGINS[joint["name"]] - ORIGINS.get(joint["parent"], Vector()) for joint in JOINTS}
timing = bpy.data.actions.new("Hiker Timing")
pitch = curve(timing, "Heel and toe", [(0, .25), (.12, 0), (.41, 0), (STANCE, -.35), (.81, -.04), (1, .25)], True)
lift = curve(timing, "Swing clearance", [(0, 0), (.12, .041), (.35, .187), (.53, .247), (.76, .135), (1, 0)])
impact = curve(timing, "Transfer weight", [(0, -.013), (.10, -.037), (.28, .012), (.50, -.013),
                                          (.60, -.037), (.78, .012), (1, -.013)], True)


def walking_feet(phase):
    feet = []
    for i, side in enumerate(SIDES):
        p = (phase + i * .5) % 1
        fore = CYCLE_DISTANCE * (STANCE / 2 - p)
        clearance = 0
        if p >= STANCE:
            u = (p - STANCE) / (1 - STANCE)
            follow_through = -CYCLE_DISTANCE * (1 - STANCE) * u * (1 - u) * (1 - 2 * u)
            fore = CYCLE_DISTANCE * STANCE * (smooth(u) - .5) + follow_through
            clearance = lift.evaluate(u)
        toes = pitch.evaluate(p)
        tilt = rotation(-toes)
        # Sole pivot compensation keeps the heel or toe on the road as the ankle rolls.
        pivot = Vector((0, -.12, -.112 if toes >= 0 else .245))
        center = ORIGINS[side + "Foot"].copy()
        center.z = fore
        center.y += clearance
        feet.append((center + pivot - tilt @ pivot, tilt))
    return feet


def turning_feet(phase, sign):
    feet = []
    angle = phase * math.pi * sign
    inverse = rotation(y=-angle)
    lead = "Right" if sign > 0 else "Left"
    for side in SIDES:
        neutral = ORIGINS[side + "Foot"]
        if side == lead:
            moves = [(.04, .39, .45), (.72, .97, 1)]
        else:
            moves = [(.34, .76, 1)]
        planted = neutral.copy()
        yaw = 0
        for start, end, placement in moves:
            if phase < start:
                break
            next_yaw = math.pi * sign * placement
            goal = rotation(y=next_yaw) @ neutral
            if phase >= end:
                planted, yaw = goal, next_yaw
                continue
            u = (phase - start) / (end - start)
            planted = planted.lerp(goal, smooth(u))
            planted.y += .127 * math.sin(math.pi * u) ** 2
            yaw += (next_yaw - yaw) * smooth(u)
            break
        feet.append((inverse @ planted, rotation(y=yaw - angle)))
    return feet


def sample(phase, kind, sign=0):
    wave = TAU * phase
    travel = kind == "Walk"
    pivot = kind.startswith("Turn")
    turn_load = math.sin(math.pi * phase) ** 2 if pivot else 0
    sway = math.cos(wave - .6) * .045 if travel else sign * turn_load * .036
    bob = impact.evaluate(phase) if travel else -.038 * turn_load if pivot else math.sin(wave) * .011
    chest = rotation(.073 + math.sin(2 * wave) * .022 if travel else .022 * turn_load,
                     math.cos(wave - .26) * .096 if travel else sign * .11 * turn_load,
                     -sway * .88)
    root = ORIGINS["Spine"] + Vector((sway, bob, 0))
    world = {"Spine": (root, chest)}

    def upper(point):
        return root + chest @ (point - ORIGINS["Spine"])

    def orient(name, origin, aimed):
        world[name] = (origin, AXES[name].rotation_difference((aimed - origin).normalized()))

    world["Head"] = (upper(ORIGINS["Head"]), chest @ rotation(-.011 * math.sin(2 * wave),
                                                             -.061 * math.cos(wave) if travel else sign * .08 * turn_load,
                                                             sway * .28))
    world["Pack"] = (upper(ORIGINS["Pack"]), chest @ rotation(math.sin(wave - .4) * .048 if travel else 0))
    feet = walking_feet(phase) if travel else turning_feet(phase, sign) if pivot else [
        (ORIGINS[side + "Foot"], Quaternion()) for side in SIDES]
    for i, side in enumerate(SIDES):
        leg = side + "Thigh"
        hip = ORIGINS[leg] + Vector((sway, bob, -.029 * math.cos(wave + math.pi * i) if travel else 0))
        knee, ankle = chain(hip, feet[i][0], *foot_length(side), FORWARD)
        orient(leg, hip, knee)
        orient(side + "Shin", knee, ankle)
        world[side + "Foot"] = (ankle, feet[i][1])

        upper_arm = side + "UpperArm"
        shoulder = upper(ORIGINS[upper_arm])
        neutral_elbow = ORIGINS[side + "Forearm"]
        neutral_wrist = Vector(RIG_DATA["wrists"][i])
        counter = math.cos(wave + math.pi * i - .43) if travel else 0
        direction = -1 if i == 0 else 1
        wrist_goal = upper(neutral_wrist + Vector((direction * (.019 * abs(counter) + .032 * turn_load),
                                                   .067 * max(counter, 0) + .037 * turn_load,
                                                   counter * .278 + .046 * turn_load)))
        elbow, wrist = chain(shoulder, wrist_goal, (neutral_elbow - ORIGINS[upper_arm]).length,
                             (neutral_wrist - neutral_elbow).length, Vector((direction * .56, -.19, -1)))
        orient(upper_arm, shoulder, elbow)
        orient(side + "Forearm", elbow, wrist)

    result = []
    for joint in JOINTS:
        position, orientation = world[joint["name"]]
        if joint["parent"]:
            parent, parent_q = world[joint["parent"]]
            inverse = parent_q.inverted()
            position, orientation = inverse @ (position - parent), inverse @ orientation
        result.append({"pos": list(position), "q": [orientation.x, orientation.y, orientation.z, orientation.w]})
    return result


clips = []
for name, duration, segments, direction in [("Idle", 2.8, 36, 0), ("Walk", 1, 60, 0),
                                             ("TurnLeft", .94, 48, -1), ("TurnRight", .94, 48, 1)]:
    frames = [sample(i / segments, name, direction) for i in range(segments + 1)]
    if name in ("Idle", "Walk"):
        frames[-1] = frames[0]
    action = bpy.data.actions.new(name)
    rig.animation_data_create().action = action
    for index, frame in enumerate(frames):
        for joint, channels in zip(JOINTS, frame):
            bone = rig.pose.bones[joint["name"]]
            bone.location = Vector(channels["pos"]) - bind_positions[bone.name]
            bone.rotation_mode = "QUATERNION"
            x, y, z, w = channels["q"]
            bone.rotation_quaternion = Quaternion((w, x, y, z))
            bone.keyframe_insert("location", frame=index, group=bone.name)
            bone.keyframe_insert("rotation_quaternion", frame=index, group=bone.name)
    channels = {(channel.data_path, channel.array_index): channel for channel in action.fcurves}
    for index, frame in enumerate(frames):
        for joint, values in zip(JOINTS, frame):
            bone = rig.pose.bones[joint["name"]]
            location = bone.path_from_id("location")
            orientation = bone.path_from_id("rotation_quaternion")
            values["pos"] = [channels[(location, j)].evaluate(index) + bind_positions[bone.name][j] for j in range(3)]
            values["q"] = [channels[(orientation, j)].evaluate(index) for j in (1, 2, 3, 0)]
    clips.append({"name": name, "duration": duration, "frames": frames})

Path(sys.argv[-1]).write_text(json.dumps({"stride": CYCLE_DISTANCE, "stance": STANCE,
                                         "blender": bpy.app.version_string, "clips": clips}, separators=(",", ":")))
