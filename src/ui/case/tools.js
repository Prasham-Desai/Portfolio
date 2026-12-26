// Which sign each tool in a tech stack wears: its own mark where it has one, otherwise the sign of its kind.
const BY_NAME = [
  [/^unreal/i, 'Unreal Engine 5'], [/^blueprints/i, 'Blueprints'], [/^paper2d|flipbook/i, 'Paper2D'], [/behavior tree|ai controller/i, 'Behavior Trees'], [/blackboard/i, 'Blackboards'], [/navmesh/i, 'NavMesh'],
  [/chaos vehicle/i, 'Chaos Vehicles'], [/^enhanced input|rawinput|input manager/i, 'Enhanced Input'], [/^umg/i, 'UMG'], [/lumen/i, 'Lumen'], [/shadow/i, 'Lighting'], [/directx/i, 'Windows'], [/modeling/i, 'Materials'],
  [/dots|ecs|burst|job system/i, 'DOTS'], [/physics|angular/i, 'Movement'], [/addressable|catalog/i, 'Paper2D'], [/^unity/i, 'Unity 2D/3D'], [/^c#/i, 'C#'], [/photon/i, 'Photon'], [/firebase|firestore|crashlytics/i, 'Firebase'],
  [/python/i, 'Python'], [/opencv|mediapipe/i, 'Camera'], [/analytics/i, 'Audio'], [/udp|netcode|s3/i, 'REST APIs'], [/scriptable|playerprefs/i, 'Blackboards'], [/console/i, 'Unreal Editor scripting'],
];
const BY_KIND = [[/ads|monet/i, 'UI/UX'], [/ui/i, 'UMG'], [/backend|network/i, 'REST APIs']];

export const signOf = (kind, item) => (BY_NAME.find(([re]) => re.test(item)) || BY_KIND.find(([re]) => re.test(kind)) || [0, 'pipeline'])[1];
