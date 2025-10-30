-- CurrencyPro Database Schema
CREATE DATABASE currency_db;

\c currency_db;

-- Tabela de taxas de câmbio
CREATE TABLE exchange_rates (
    id SERIAL PRIMARY KEY,
    base_currency VARCHAR(3) NOT NULL,
    target_currency VARCHAR(3) NOT NULL,
    rate DECIMAL(10,6) NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    converted_amount DECIMAL(15,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabela de alertas de preço
CREATE TABLE price_alerts (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    from_currency VARCHAR(3) NOT NULL,
    to_currency VARCHAR(3) NOT NULL,
    target_rate DECIMAL(10,6) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabela de histórico de taxas
CREATE TABLE historical_rates (
    id SERIAL PRIMARY KEY,
    base_currency VARCHAR(3) NOT NULL,
    target_currency VARCHAR(3) NOT NULL,
    rate DECIMAL(10,6) NOT NULL,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Dados iniciais de exemplo
INSERT INTO historical_rates (base_currency, target_currency, rate) VALUES
('USD', 'BRL', 5.20),
('EUR', 'BRL', 5.60),
('GBP', 'BRL', 6.50),
('USD', 'EUR', 0.92),
('EUR', 'USD', 1.08);

-- Índices para performance
CREATE INDEX idx_exchange_rates_currency ON exchange_rates(base_currency, target_currency);
CREATE INDEX idx_exchange_rates_date ON exchange_rates(created_at);
CREATE INDEX idx_price_alerts_email ON price_alerts(email);
CREATE INDEX idx_historical_rates_date ON historical_rates(recorded_at);

-- Visualização para relatórios
CREATE VIEW currency_stats AS
SELECT 
    base_currency,
    target_currency,
    COUNT(*) as total_conversions,
    AVG(rate) as avg_rate,
    MAX(created_at) as last_conversion
FROM exchange_rates 
GROUP BY base_currency, target_currency;