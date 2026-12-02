import { RequestMethod, type DynamicModule, type ForwardReference, type Type } from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA, MODULE_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { AppModule } from './app.module';
import { BEFORE_CONSENT } from './common/decorators/before-consent.decorator';
import { IS_PUBLIC } from './common/decorators/public.decorator';
import { REQUIRED_ROLES } from './common/decorators/roles.decorator';
import { IntegrationKeyGuard } from './integrations/integration-auth';

/**
 * Quién puede llamar a cada ruta de la API, leído de los mismos metadatos que consultan los guardas
 * (`JwtGuard`, `RolesGuard`, `IntegrationKeyGuard`). Una ruta nueva o un cambio de acceso tiene que
 * figurar aquí: ninguna queda abierta por olvido.
 *
 *   pública                sin sesión
 *   clave de integración   sólo otro sistema, con su clave
 *   sesión                 cualquier usuario con sesión; el servicio filtra los datos por su rol
 *   ADMIN, ADMIN TEACHER   sólo esos roles
 *   · antes de aceptar     se puede usar sin haber aceptado la política de datos vigente
 */
const POLICY: Record<string, string> = {
  // RealtimeController
  'GET /realtime/events': 'sesión · antes de aceptar',
  'POST /realtime/courses/:courseGuid/lock': 'ADMIN TEACHER',
  'DELETE /realtime/courses/:courseGuid/lock': 'ADMIN TEACHER',
  // StorageController
  'POST /storage/upload': 'ADMIN TEACHER',
  'DELETE /storage/upload': 'ADMIN TEACHER',
  'GET /storage/download/*': 'pública',
  // SettingsController
  'GET /settings': 'pública',
  'POST /settings': 'ADMIN',
  'GET /settings/legal-versions': 'ADMIN',
  'GET /settings/legal-versions/:id': 'ADMIN',
  'GET /settings/certificates': 'ADMIN',
  'POST /settings/certificates': 'ADMIN',
  'GET /settings/signature': 'ADMIN TEACHER',
  'POST /settings/signature': 'ADMIN TEACHER',
  'GET /settings/signature/course/:courseGuid': 'ADMIN',
  // MailController
  'GET /email-templates/events': 'ADMIN',
  'PUT /email-templates/:id': 'ADMIN',
  // NotificationsController
  'GET /notifications': 'sesión',
  'GET /notifications/unread': 'sesión',
  'PATCH /notifications/read-all': 'sesión',
  'DELETE /notifications': 'sesión',
  'POST /notifications/messages': 'sesión',
  'GET /notifications/messages/contacts': 'sesión',
  'GET /notifications/messages/search': 'sesión',
  'GET /notifications/messages/requests': 'sesión',
  'POST /notifications/messages/requests': 'sesión',
  'PATCH /notifications/messages/requests/:id': 'sesión',
  'GET /notifications/messages/:contactGuid': 'sesión',
  'PATCH /notifications/messages/:contactGuid/read': 'sesión',
  'DELETE /notifications/messages/:contactGuid': 'sesión',
  // AuthController
  'POST /auth/login': 'pública',
  'POST /auth/set-password': 'pública',
  'POST /auth/access-requests': 'pública',
  'POST /auth/verify-email': 'pública',
  'POST /auth/confirm-email': 'pública',
  'POST /auth/forgot-password': 'pública',
  'POST /auth/reset-password': 'pública',
  'POST /auth/reset-password/check': 'pública',
  'POST /auth/logout': 'sesión · antes de aceptar',
  'GET /auth/me': 'sesión · antes de aceptar',
  'POST /auth/me/data-consent': 'sesión · antes de aceptar',
  'PATCH /auth/me': 'sesión',
  'POST /auth/me/photo': 'sesión',
  'DELETE /auth/me/photo': 'sesión',
  'GET /auth/users': 'ADMIN',
  'POST /auth/users': 'ADMIN',
  'POST /auth/users/:guid/temporary-password': 'ADMIN',
  'PATCH /auth/users/:guid': 'ADMIN',
  'GET /auth/users/:guid/course-targets': 'ADMIN',
  'DELETE /auth/users/:guid': 'ADMIN',
  'GET /auth/access-requests/pending-count': 'ADMIN',
  'GET /auth/access-requests': 'ADMIN',
  'POST /auth/access-requests/:id/approve': 'ADMIN',
  'POST /auth/access-requests/:id/reject': 'ADMIN',
  // CoursesController
  'GET /courses': 'sesión',
  'GET /courses/user/:userGuid': 'ADMIN',
  'GET /courses/:guid/manage': 'ADMIN TEACHER',
  'GET /courses/:guid': 'sesión',
  'POST /courses': 'ADMIN',
  'PATCH /courses/:guid': 'ADMIN TEACHER',
  'POST /courses/:guid/assign': 'ADMIN',
  'DELETE /courses/:guid': 'ADMIN',
  'POST /courses/:courseGuid/modules': 'ADMIN TEACHER',
  'PATCH /courses/modules/:moduleGuid': 'ADMIN TEACHER',
  'DELETE /courses/modules/:moduleGuid': 'ADMIN TEACHER',
  'POST /courses/modules/:moduleGuid/resources': 'ADMIN TEACHER',
  'PATCH /courses/:courseGuid/modules/order': 'ADMIN TEACHER',
  'PATCH /courses/modules/:moduleGuid/resources/order': 'ADMIN TEACHER',
  'PATCH /courses/resources/:resourceGuid': 'ADMIN TEACHER',
  'DELETE /courses/resources/:resourceGuid': 'ADMIN TEACHER',
  'GET /courses/quiz/:resourceGuid/status': 'sesión',
  'POST /courses/quiz/:resourceGuid/start': 'sesión',
  'POST /courses/quiz/:resourceGuid/submit': 'sesión',
  // AssessmentsController
  'POST /assessments/assignments/:assignmentGuid/submissions': 'sesión',
  'GET /assessments/assignments/:assignmentGuid/submissions/mine': 'sesión',
  'GET /assessments/examiner/submissions': 'ADMIN TEACHER',
  'GET /assessments/examiner/submissions/summary': 'ADMIN TEACHER',
  'GET /assessments/examiner/quizzes': 'ADMIN TEACHER',
  'GET /assessments/examiner/quizzes/blocked': 'ADMIN TEACHER',
  'GET /assessments/examiner/quizzes/summary': 'ADMIN TEACHER',
  'PATCH /assessments/submissions/:guid/grade': 'ADMIN TEACHER',
  'POST /assessments/quiz/:resourceGuid/students/:studentGuid/new-attempt': 'ADMIN TEACHER',
  // StudentsController
  'GET /students/progress/:courseGuid': 'sesión',
  'POST /students/complete-resource': 'sesión',
  'GET /students/metrics': 'sesión',
  'GET /students/active-days': 'sesión',
  'POST /students/heartbeat': 'sesión',
  // EnrollmentsController
  'GET /enrollments/:courseGuid': 'ADMIN TEACHER',
  'GET /enrollments/:courseGuid/candidates': 'ADMIN TEACHER',
  'POST /enrollments/:courseGuid': 'ADMIN TEACHER',
  'DELETE /enrollments/:courseGuid/:userGuid': 'ADMIN TEACHER',
  // CertificatesController
  'GET /certificates': 'sesión',
  'GET /certificates/awaiting-grading': 'sesión',
  'GET /certificates/verify/:code': 'pública',
  'GET /certificates/:guid/pdf': 'sesión',
  // DashboardsController
  'GET /dashboards/admin': 'ADMIN',
  'GET /dashboards/monitoring': 'ADMIN TEACHER',
  'GET /dashboards/monitoring/summary': 'ADMIN TEACHER',
  'GET /dashboards/monitoring/:courseGuid/:studentGuid': 'ADMIN TEACHER',
  // IntegrationApiController
  'POST /integration/v1/enrollment-requests': 'clave de integración',
  'GET /integration/v1/enrollment-requests/:externalId': 'clave de integración',
  'DELETE /integration/v1/enrollment-requests/:externalId': 'clave de integración',
  // IntegrationAdminController
  'GET /integration/clients': 'ADMIN',
  'POST /integration/clients': 'ADMIN',
  'POST /integration/clients/:id/key': 'ADMIN',
  'DELETE /integration/clients/:id/key': 'ADMIN',
  'PUT /integration/clients/:id/callback': 'ADMIN',
  'POST /integration/clients/:id/callback/test': 'ADMIN',
  'DELETE /integration/clients/:id': 'ADMIN',
  'GET /integration/infractions': 'ADMIN',
  'PUT /integration/infractions/:id/course': 'ADMIN',
  'DELETE /integration/requests/:guid': 'ADMIN',
  // HealthController
  'GET /health': 'pública',
};

type ModuleEntry = Type | DynamicModule | ForwardReference;
type Handler = Type;

/** Los controladores de la aplicación, siguiendo los `imports` de cada módulo desde `AppModule`. */
function controllersOf(root: Type): Type[] {
  const seen = new Set<unknown>();
  const controllers = new Set<Type>();
  const visit = (entry: ModuleEntry | undefined): void => {
    if (!entry || seen.has(entry)) return;
    seen.add(entry);
    if ('forwardRef' in entry) return visit(entry.forwardRef() as ModuleEntry);
    const dynamic = 'module' in entry ? entry : undefined;
    const moduleClass = dynamic?.module ?? (entry as Type);
    const metadata = <T>(key: string): T[] => (Reflect.getMetadata(key, moduleClass) as T[] | undefined) ?? [];
    for (const controller of [...metadata<Type>(MODULE_METADATA.CONTROLLERS), ...(dynamic?.controllers ?? [])]) {
      controllers.add(controller);
    }
    for (const imported of [...metadata<ModuleEntry>(MODULE_METADATA.IMPORTS), ...(dynamic?.imports ?? [])]) {
      visit(imported as ModuleEntry);
    }
  };
  visit(root);
  return [...controllers];
}

const reflector = new Reflector();

function accessOf(handler: Handler, controller: Type): string {
  const targets = [handler, controller];
  const guards = targets.flatMap(
    (target) => (Reflect.getMetadata(GUARDS_METADATA, target) as unknown[] | undefined) ?? [],
  );
  const roles = reflector.getAllAndOverride<string[] | undefined>(REQUIRED_ROLES, targets);
  const access = guards.includes(IntegrationKeyGuard)
    ? 'clave de integración'
    : reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, targets)
      ? 'pública'
      : roles?.length
        ? roles.join(' ')
        : 'sesión';
  return reflector.getAllAndOverride<boolean | undefined>(BEFORE_CONSENT, targets)
    ? `${access} · antes de aceptar`
    : access;
}

/** `GET /courses/:guid`: el método y la ruta, sin el prefijo `/api` que pone `main.ts`. */
function routesOf(controller: Type): [string, string][] {
  const base = Reflect.getMetadata(PATH_METADATA, controller) as string;
  return Object.getOwnPropertyNames(controller.prototype).flatMap((name): [string, string][] => {
    const handler: unknown = (controller.prototype as Record<string, unknown>)[name];
    const method =
      typeof handler === 'function' ? (Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod) : undefined;
    if (method === undefined) return [];
    const path = `/${base}/${Reflect.getMetadata(PATH_METADATA, handler as Handler) as string}`
      .replace(/\/+/g, '/')
      .replace(/(.)\/$/, '$1');
    return [[`${RequestMethod[method]} ${path}`, accessOf(handler as Handler, controller)]];
  });
}

describe('política de acceso', () => {
  it('cada ruta tiene el acceso de la tabla, y la tabla no nombra rutas que ya no existen', () => {
    const routes = Object.fromEntries(controllersOf(AppModule).flatMap(routesOf));
    expect(routes).toEqual(POLICY);
  });
});
