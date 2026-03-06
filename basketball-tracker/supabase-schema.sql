-- =============================================
-- BASKETBALL TRACKER - Schema Supabase
-- Ejecutar en: Supabase > SQL Editor
-- =============================================

-- 1. Perfiles de usuario (extiende auth.users)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'jugador' CHECK (rol IN ('jugador', 'entrenador'))
);

-- 2. Rutinas de tiro
CREATE TABLE rutinas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  descripcion TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Series que componen una rutina (plantilla)
CREATE TABLE series_rutina (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rutina_id UUID NOT NULL REFERENCES rutinas(id) ON DELETE CASCADE,
  zona TEXT NOT NULL,
  tipo_tiro TEXT NOT NULL,
  cantidad_intentos INTEGER NOT NULL DEFAULT 10,
  orden INTEGER NOT NULL DEFAULT 0
);

-- 4. Sesiones ejecutadas
CREATE TABLE sesiones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  rutina_id UUID NOT NULL REFERENCES rutinas(id),
  fecha TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Series ejecutadas dentro de una sesión
CREATE TABLE series_ejecutadas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sesion_id UUID NOT NULL REFERENCES sesiones(id) ON DELETE CASCADE,
  zona TEXT NOT NULL,
  tipo_tiro TEXT NOT NULL,
  intentos INTEGER NOT NULL,
  encestadas INTEGER NOT NULL
);

-- =============================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE rutinas ENABLE ROW LEVEL SECURITY;
ALTER TABLE series_rutina ENABLE ROW LEVEL SECURITY;
ALTER TABLE sesiones ENABLE ROW LEVEL SECURITY;
ALTER TABLE series_ejecutadas ENABLE ROW LEVEL SECURITY;

-- Profiles: cada uno ve el suyo; entrenadores ven todos
CREATE POLICY "profiles_self" ON profiles FOR ALL USING (auth.uid() = id);
CREATE POLICY "profiles_coach_read" ON profiles FOR SELECT
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND rol = 'entrenador'));

-- Rutinas: propias
CREATE POLICY "rutinas_own" ON rutinas FOR ALL USING (usuario_id = auth.uid());

-- Series rutina: via rutina propia
CREATE POLICY "series_rutina_own" ON series_rutina FOR ALL
  USING (rutina_id IN (SELECT id FROM rutinas WHERE usuario_id = auth.uid()));

-- Sesiones: propias + entrenador puede leer todas
CREATE POLICY "sesiones_own" ON sesiones FOR ALL USING (usuario_id = auth.uid());
CREATE POLICY "sesiones_coach_read" ON sesiones FOR SELECT
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND rol = 'entrenador'));

-- Series ejecutadas: via sesión propia + entrenador
CREATE POLICY "series_ej_own" ON series_ejecutadas FOR ALL
  USING (sesion_id IN (SELECT id FROM sesiones WHERE usuario_id = auth.uid()));
CREATE POLICY "series_ej_coach_read" ON series_ejecutadas FOR SELECT
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND rol = 'entrenador'));

-- =============================================
-- AUTO-CREAR PROFILE AL REGISTRARSE
-- =============================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO profiles (id, nombre, rol)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'nombre', 'Jugador'), 'jugador')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
