import { ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import Layout from '../../app/layouts/default.vue'

test.each(['/ordenes', '/ordenes/', '/mecanico'])('la sesión real puede abrir %s a través del layout', (path) => {
  Object.assign(globalThis, {
    useRoute: () => ({ path }),
    useAuthApi: () => ({ user: ref({ rol: 'ADMIN', email: 'admin@example.test' }), workshopName: ref('Taller'), puedeAdministrar: ref(true), homePath: ref('/') }),
    useTheme: () => ({ isDark: ref(false) }),
    ownerInitials: () => 'AD',
  })
  useDatabase.mockReturnValue({ db: ref({ notifications: [], issuerVatCondition: '' }), activeOrders: ref([]), lowStock: ref([]), expireAppointmentOrders: jest.fn() })
  useOwnerAccount.mockReturnValue({ owner: ref(null), mechanic: ref(null), isMechanic: ref(false) })
  const layout = mount(Layout, {
    slots: { default: '<div data-testid="pagina">Órdenes conectadas</div>' },
    global: { mocks: { ownerInitials: () => 'AD' }, stubs: { ClientOnly: { template: '<div><slot /></div>' }, CommonThemeToggle: true } },
  })
  expect(layout.find('[data-testid="pagina"]').exists()).toBe(true)
  expect(layout.text()).not.toContain('cuando se conecte el módulo')
})

test.each([false, true])('cerrar sesión redirige al login solo si termina correctamente (error: %s)', async falla => {
  let terminar
  const logout = jest.fn(() => new Promise((resolve, reject) => { terminar = () => falla ? reject(new Error('Sin conexión')) : resolve() }))
  Object.assign(globalThis, {
    useRoute: () => ({ path: '/ordenes' }),
    useAuthApi: () => ({ user: ref({ rol: 'ADMIN', email: 'admin@example.test' }), workshopName: ref('Taller'), puedeAdministrar: ref(true), homePath: ref('/'), logout }),
    useTheme: () => ({ isDark: ref(false) }), ownerInitials: () => 'AD',
  })
  navigateTo.mockClear()
  const layout = mount(Layout, { global: { mocks: { ownerInitials: () => 'AD' }, stubs: {
    ClientOnly: { template: '<div><slot /></div>' }, CommonThemeToggle: true, CommonModalDialog: { template: '<section><slot /></section>' },
  } } })
  await layout.get('[aria-label="Abrir perfil y configuración"]').trigger('click')
  const cerrar = layout.findAll('button').find(b => b.text() === 'Cerrar sesión')
  await cerrar.trigger('click')
  expect(cerrar.element.disabled).toBe(true)
  expect(navigateTo).not.toHaveBeenCalled()
  await cerrar.trigger('click')
  expect(logout).toHaveBeenCalledTimes(1)
  terminar()
  await flushPromises()
  if (falla) {
    expect(navigateTo).not.toHaveBeenCalled()
    expect(layout.get('[role=alert]').text()).toContain('No pudimos cerrar la sesión')
    expect(cerrar.element.disabled).toBe(false)
  } else {
    expect(navigateTo).toHaveBeenCalledWith('/login', { replace: true })
    expect(layout.find('.settings-account-actions').exists()).toBe(false)
  }
})
