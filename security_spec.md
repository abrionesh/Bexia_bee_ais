# Especificación de Seguridad Firestore — BexIA

## 1. Invariantes de Datos
1. **Aislamiento de PII**: El correo electrónico y los datos fiscales residen en `users/{userId}/private/info`, accesibles únicamente por el propietario o por un administrador verificado de AsExIA (`email_verified == true`).
2. **Propiedad estricta de negocios y publicaciones**: Un negocio (`businesses/{businessId}`) solo puede ser creado, leído, editado o eliminado por su `ownerId` (`request.auth.uid`) o un administrador AsExIA.
3. **Integridad relacional (Master Gate)**: Una publicación (`posts/{postId}`) o franja de calendario (`calendarSlots/{slotId}`) no puede crearse sin que exista el negocio padre (`businesses/$(businessId)`) perteneciente al mismo `request.auth.uid`.
4. **Bloqueo de estado terminal**: Una publicación en estado `publicado` queda bloqueada frente a modificaciones de contenido o reversión de estado por parte de usuarios estándar; solo un administrador AsExIA puede intervenir.
5. **Prevención de escalada de privilegios**: Ningún usuario puede asignarse `role: 'admin'` al crear o actualizar su documento en `users/{userId}`.
6. **Integridad temporal y sin campos fantasma**: Todos los `createdAt` y `updatedAt` se validan contra `request.time`, y todas las creaciones/actualizaciones aplican listas cerradas de claves (`hasOnly`).

## 2. "Dirty Dozen" Payloads (Pruebas de Rechazo Obligatorio)
1. **Shadow Field en User**: `{ uid, displayName, role: 'usuario', plan: 'inicial', planStatus: 'activo', isVerified: true }` -> Rechazado por `hasOnly`.
2. **Escalada de rol en creación de User**: `{ uid, displayName, role: 'admin', plan: 'inicial', ... }` -> Rechazado por `incoming().role == 'usuario'`.
3. **Escalada de rol en actualización de User**: `update({ role: 'admin' })` -> Rechazado por `affectedKeys().hasOnly(...)`.
4. **Suplantación de correo Admin sin verificar**: Token con `email: 'abrionesh@gmail.com'` y `email_verified: false` -> Rechazado por `email_verified == true`.
5. **Lectura de PII ajena**: Usuario B intentando `get(/users/userA/private/info)` -> Rechazado por `isOwner(userId)`.
6. **Consulta masiva sin filtro**: `list(/businesses)` sin filtro o intentando leer todos los negocios como usuario normal -> Rechazado porque `allow list` exige `resource.data.ownerId == request.auth.uid`.
7. **Post huérfano**: Crear `posts/p1` con `businessId: 'inexistente'` -> Rechazado por `exists(/businesses/inexistente)`.
8. **Secuestro de Post de otro usuario**: Crear `posts/p2` apuntando a un `businessId` propiedad de otro UID -> Rechazado por `get(/businesses/$(businessId)).data.ownerId == request.auth.uid`.
9. **ID Poisoning**: Crear documento con ID de 200 caracteres o caracteres inválidos (`../../hack`) -> Rechazado por `isValidId()`.
10. **Denial of Wallet (texto gigante)**: Crear `Business` con `valueProposition` de 50.000 caracteres -> Rechazado por `.size() <= 1200`.
11. **Modificación de Post ya publicado**: Usuario estándar intentando cambiar `caption` o `status: 'borrador'` de un post con `existing().status == 'publicado'` -> Rechazado por bloqueo de estado terminal.
12. **Falsificación de timestamp**: Enviar `createdAt: Timestamp(2020-01-01)` en lugar de `request.time` -> Rechazado por `incoming().createdAt == request.time`.
