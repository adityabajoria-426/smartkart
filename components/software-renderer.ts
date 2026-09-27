import * as THREE from 'three';

/** CPU projection fallback for browsers without WebGL. Uses the same 3D scene. */
export class SoftwareRenderer {
  domElement = document.createElement('canvas');
  shadowMap = { enabled: false, type: THREE.PCFSoftShadowMap as THREE.ShadowMapType };
  toneMapping: THREE.ToneMapping = THREE.ACESFilmicToneMapping;
  toneMappingExposure = 1;
  private context: CanvasRenderingContext2D;
  private ratio = 1;
  private width = 1;
  private height = 1;
  constructor() { const ctx = this.domElement.getContext('2d'); if (!ctx) throw new Error('Canvas rendering unavailable'); this.context = ctx; }
  setPixelRatio(ratio: number) { this.ratio = Math.min(ratio, 1.5); }
  setSize(width: number, height: number) { this.width = width; this.height = height; this.domElement.width = width * this.ratio; this.domElement.height = height * this.ratio; this.domElement.style.width = width + 'px'; this.domElement.style.height = height + 'px'; }
  render(scene: THREE.Scene, camera: THREE.Camera) {
    scene.updateMatrixWorld(); camera.updateMatrixWorld();
    const ctx = this.context, w = this.width, h = this.height;
    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.fillStyle = scene.background instanceof THREE.Color ? scene.background.getStyle() : '#edf2f8'; ctx.fillRect(0, 0, w, h);
    type Face = { points: number[][]; color: string; alpha: number; depth: number };
    const faces: Face[] = [], projection = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const light = new THREE.Vector3(-.45, 1, .5).normalize();
    const baseFaces = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
    const instance = new THREE.Matrix4(), matrix = new THREE.Matrix4(), instanceColor = new THREE.Color();
    const addBox = (mesh: THREE.Mesh, world: THREE.Matrix4, color: THREE.Color, opacity: number) => {
      const geom = mesh.geometry;
      if (!geom.boundingBox) geom.computeBoundingBox();
      const bounds = geom.boundingBox!;
      const corners: THREE.Vector3[] = [];
      for (let z = 0; z < 2; z++) for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) corners.push(new THREE.Vector3(x ? bounds.max.x : bounds.min.x, y ? bounds.max.y : bounds.min.y, z ? bounds.max.z : bounds.min.z).applyMatrix4(world));
      const center = new THREE.Vector3().setFromMatrixPosition(world);
      const towardCamera = camera.position.clone().sub(center).normalize();
      const normals = [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(1, 0, 0)];
      const normalMatrix = new THREE.Matrix3().getNormalMatrix(world);
      baseFaces.forEach((indices, f) => {
        const normal = normals[f].applyMatrix3(normalMatrix).normalize();
        if (normal.dot(towardCamera) <= 0) return;
        const worldPoints = indices.map(i => corners[i]);
        let depth = worldPoints.reduce((sum, p) => sum + p.clone().applyMatrix4(camera.matrixWorldInverse).z, 0) / 4;
        // Large horizontal floor faces must paint before individual fixtures.
        if (center.y <= 0) depth = -10000 + center.y * 100;
        else if (center.y < .3) depth -= 1000;
        const points = worldPoints.map(p => { const v = p.clone().applyMatrix4(projection); return [(v.x + 1) * w / 2, (1 - v.y) * h / 2]; });
        if (points.every(p => p[0] < -3) || points.every(p => p[0] > w + 3) || points.every(p => p[1] < -3) || points.every(p => p[1] > h + 3)) return;
        const shade = .69 + .28 * Math.max(0, normal.dot(light));
        faces.push({ points, color: color.clone().multiplyScalar(shade).getStyle(), alpha: opacity, depth });
      });
    };
    scene.traverseVisible(object => {
      if (!(object instanceof THREE.Mesh)) return;
      const mat = (Array.isArray(object.material) ? object.material[0] : object.material) as THREE.MeshStandardMaterial;
      if (!mat.color) return;
      if (object instanceof THREE.InstancedMesh) {
        for (let i = 0; i < object.count; i++) { object.getMatrixAt(i, instance); matrix.multiplyMatrices(object.matrixWorld, instance); instanceColor.copy(mat.color); if (object.instanceColor) object.getColorAt(i, instanceColor); addBox(object, matrix, instanceColor, mat.opacity); }
      } else addBox(object, object.matrixWorld, mat.color, mat.opacity);
    });
    faces.sort((a, b) => a.depth - b.depth);
    for (const face of faces) { ctx.globalAlpha = face.alpha; ctx.fillStyle = face.color; ctx.beginPath(); face.points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  dispose() { this.domElement.width = 1; this.domElement.height = 1; }
}
