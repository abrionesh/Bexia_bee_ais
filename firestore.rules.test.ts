/**
 * Matriz de validación de payloads adversarios ("Dirty Dozen") para firestore.rules.
 * Documenta los 12 casos de prueba de identidad, integridad, bloqueo de estado y aislamiento PII.
 */
export const dirtyDozenSecurityCases = [
  {
    id: 1,
    name: 'Shadow Field en User',
    target: 'users/userA',
    expected: 'PERMISSION_DENIED',
    reason: 'hasOnly bloquea campos fantasma como isVerified'
  },
  {
    id: 2,
    name: 'Escalada de rol al crear User',
    target: 'users/userA',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().role debe ser usuario salvo bootstrap admin verificado'
  },
  {
    id: 3,
    name: 'Escalada de rol al actualizar User',
    target: 'users/userA',
    expected: 'PERMISSION_DENIED',
    reason: 'affectedKeys().hasOnly excluye el campo role'
  },
  {
    id: 4,
    name: 'Suplantación de email admin sin verificar',
    target: 'admins/spoofUid',
    expected: 'PERMISSION_DENIED',
    reason: 'isBootstrapAdmin exige email_verified == true'
  },
  {
    id: 5,
    name: 'Lectura de PII ajena',
    target: 'users/userA/private/info',
    expected: 'PERMISSION_DENIED',
    reason: 'Solo isOwner(userId) o isAdmin() pueden leer private/info'
  },
  {
    id: 6,
    name: 'Listado sin filtro de negocios',
    target: 'businesses',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list exige resource.data.ownerId == request.auth.uid'
  },
  {
    id: 7,
    name: 'Post huérfano sin negocio padre',
    target: 'posts/postOrphan',
    expected: 'PERMISSION_DENIED',
    reason: 'exists(/businesses/$(incoming().businessId)) falla'
  },
  {
    id: 8,
    name: 'Post apuntando a negocio de otro propietario',
    target: 'posts/postHijack',
    expected: 'PERMISSION_DENIED',
    reason: 'get(/businesses/...).data.ownerId == request.auth.uid falla'
  },
  {
    id: 9,
    name: 'ID Poisoning con ruta inválida',
    target: 'businesses/../../hack',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId exige ^[a-zA-Z0-9_\\-]+$ y <= 128 chars'
  },
  {
    id: 10,
    name: 'Denial of Wallet por texto gigante',
    target: 'businesses/biz1',
    expected: 'PERMISSION_DENIED',
    reason: 'valueProposition.size() <= 1200'
  },
  {
    id: 11,
    name: 'Reversión de estado terminal publicado',
    target: 'posts/published1',
    expected: 'PERMISSION_DENIED',
    reason: 'existing().status == publicado bloquea cambios de contenido/estado a usuarios estándar'
  },
  {
    id: 12,
    name: 'Falsificación de createdAt',
    target: 'events/ev1',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().createdAt == request.time es obligatorio'
  }
];
