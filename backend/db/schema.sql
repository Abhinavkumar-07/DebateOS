-- Run this in your Supabase SQL editor to set up the database

-- Debates table
CREATE TABLE IF NOT EXISTS debates (
  id            TEXT PRIMARY KEY,
  claim         TEXT NOT NULL,
  user_id       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  max_rounds    INTEGER DEFAULT 3,
  pro_total     INTEGER DEFAULT 0,
  def_total     INTEGER DEFAULT 0,
  verdict       TEXT CHECK (verdict IN ('prosecutor', 'defender', 'tie')),
  confidence    INTEGER CHECK (confidence BETWEEN 0 AND 100),
  verdict_reasoning TEXT,
  pro_arguments JSONB DEFAULT '[]',
  def_arguments JSONB DEFAULT '[]',
  fallacy_alerts JSONB DEFAULT '[]',
  round_scores  JSONB DEFAULT '[]',
  is_public     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Index for user history queries
CREATE INDEX IF NOT EXISTS debates_user_id_idx ON debates(user_id);
CREATE INDEX IF NOT EXISTS debates_created_at_idx ON debates(created_at DESC);
CREATE INDEX IF NOT EXISTS debates_claim_idx ON debates USING gin(to_tsvector('english', claim));

-- Row-level security: anyone can read public debates
ALTER TABLE debates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public debates are viewable by everyone"
  ON debates FOR SELECT USING (is_public = TRUE);

CREATE POLICY "Users can view their own debates"
  ON debates FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own debates"
  ON debates FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

-- Rate limiting table (tracks debate count per user per day)
CREATE TABLE IF NOT EXISTS rate_limits (
  user_id   UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  date      DATE DEFAULT CURRENT_DATE,
  count     INTEGER DEFAULT 0,
  PRIMARY KEY (user_id, date)
);

-- Function to check and increment rate limit
CREATE OR REPLACE FUNCTION check_rate_limit(p_user_id UUID, p_limit INTEGER DEFAULT 5)
RETURNS BOOLEAN AS $$
DECLARE
  current_count INTEGER;
BEGIN
  INSERT INTO rate_limits (user_id, date, count)
  VALUES (p_user_id, CURRENT_DATE, 1)
  ON CONFLICT (user_id, date)
  DO UPDATE SET count = rate_limits.count + 1
  RETURNING count INTO current_count;
  
  RETURN current_count <= p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ─── Debate of the Day ────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS debate_of_day (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date            DATE UNIQUE NOT NULL DEFAULT CURRENT_DATE,
  claim           TEXT NOT NULL,
  category        TEXT DEFAULT 'general',
  difficulty      TEXT DEFAULT 'intermediate',
  why_interesting TEXT DEFAULT '',
  source_headline TEXT DEFAULT '',
  pro_wins        INTEGER DEFAULT 0,
  def_wins        INTEGER DEFAULT 0,
  draws           INTEGER DEFAULT 0,
  total_debates   INTEGER DEFAULT 0,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE debate_of_day ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read debate of day"
  ON debate_of_day FOR SELECT USING (true);

CREATE OR REPLACE FUNCTION update_dotd_stats(p_date DATE, p_verdict TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE debate_of_day
  SET total_debates = total_debates + 1,
      pro_wins = pro_wins + CASE WHEN p_verdict = 'prosecutor' THEN 1 ELSE 0 END,
      def_wins = def_wins + CASE WHEN p_verdict = 'defender'   THEN 1 ELSE 0 END,
      draws    = draws    + CASE WHEN p_verdict = 'tie'        THEN 1 ELSE 0 END
  WHERE date = p_date;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ─── User Critical Thinking Scores ───────────────────────────────────────────

CREATE TABLE IF NOT EXISTS user_scores (
  user_id           UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  total_debates     INTEGER DEFAULT 0,
  total_rounds      INTEGER DEFAULT 0,
  avg_logic         NUMERIC(4,2) DEFAULT 0,
  avg_evidence      NUMERIC(4,2) DEFAULT 0,
  avg_rhetoric      NUMERIC(4,2) DEFAULT 0,
  fallacies_made    INTEGER DEFAULT 0,
  wins_vs_ai        INTEGER DEFAULT 0,
  losses_vs_ai      INTEGER DEFAULT 0,
  critical_score    INTEGER DEFAULT 500,
  streak            INTEGER DEFAULT 0,
  longest_streak    INTEGER DEFAULT 0,
  last_debate_date  DATE,
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE user_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own score"   ON user_scores FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own score" ON user_scores FOR ALL    USING (auth.uid() = user_id);

-- Upsert function called after every debate
CREATE OR REPLACE FUNCTION update_user_score(
  p_user_id       UUID,
  p_logic         INTEGER,
  p_evidence      INTEGER,
  p_rhetoric      INTEGER,
  p_fallacies     INTEGER,
  p_won           BOOLEAN,
  p_debate_date   DATE DEFAULT CURRENT_DATE
) RETURNS INTEGER AS $$
DECLARE
  current_streak  INTEGER := 0;
  last_date       DATE;
  new_score       INTEGER;
  score_delta     INTEGER;
BEGIN
  SELECT streak, last_debate_date INTO current_streak, last_date
  FROM user_scores WHERE user_id = p_user_id;

  -- Streak logic
  IF last_date = p_debate_date - 1 THEN
    current_streak := current_streak + 1;
  ELSIF last_date < p_debate_date - 1 OR last_date IS NULL THEN
    current_streak := 1;
  END IF;

  -- ELO-style score delta
  score_delta := (p_logic + p_evidence + p_rhetoric) - (p_fallacies * 3);
  IF p_won THEN score_delta := score_delta + 15; END IF;

  INSERT INTO user_scores (
    user_id, total_debates, total_rounds, avg_logic, avg_evidence, avg_rhetoric,
    fallacies_made, wins_vs_ai, losses_vs_ai, critical_score,
    streak, longest_streak, last_debate_date, updated_at
  ) VALUES (
    p_user_id, 1, 1, p_logic, p_evidence, p_rhetoric,
    p_fallacies, CASE WHEN p_won THEN 1 ELSE 0 END,
    CASE WHEN NOT p_won THEN 1 ELSE 0 END,
    500 + score_delta, current_streak, current_streak, p_debate_date, NOW()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    total_debates   = user_scores.total_debates + 1,
    total_rounds    = user_scores.total_rounds + 1,
    avg_logic       = ROUND((user_scores.avg_logic * user_scores.total_debates + p_logic)   / (user_scores.total_debates + 1), 2),
    avg_evidence    = ROUND((user_scores.avg_evidence * user_scores.total_debates + p_evidence) / (user_scores.total_debates + 1), 2),
    avg_rhetoric    = ROUND((user_scores.avg_rhetoric * user_scores.total_debates + p_rhetoric) / (user_scores.total_debates + 1), 2),
    fallacies_made  = user_scores.fallacies_made + p_fallacies,
    wins_vs_ai      = user_scores.wins_vs_ai + CASE WHEN p_won THEN 1 ELSE 0 END,
    losses_vs_ai    = user_scores.losses_vs_ai + CASE WHEN NOT p_won THEN 1 ELSE 0 END,
    critical_score  = GREATEST(0, user_scores.critical_score + score_delta),
    streak          = current_streak,
    longest_streak  = GREATEST(user_scores.longest_streak, current_streak),
    last_debate_date = p_debate_date,
    updated_at      = NOW()
  RETURNING critical_score INTO new_score;

  RETURN COALESCE(new_score, 500 + score_delta);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
