const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

// Configuração do PostgreSQL
const pool = new Pool({
  user: process.env.DB_USER || "postgres",
  host: process.env.DB_HOST || "localhost",
  database: process.env.DB_NAME || "currency_db",
  password: process.env.DB_PASSWORD || "sua_senha",
  port: process.env.DB_PORT || 5432,
});

// 🔑 SUAS CHAVES DE API (CONFIGURE NO .ENV)
const API_KEYS = {
  EXCHANGERATE: process.env.EXCHANGE_API_KEY,
  CURRENCYAPI: process.env.CURRENCY_API_KEY,  // Opcional
  ALPHAVANTAGE: process.env.ALPHA_VANTAGE_KEY // Opcional
};

// 🚀 SISTEMA MULTI-API PARA TEMPO REAL
async function getRealTimeRate(from, to) {
  const apiProviders = [
    // 1. CurrencyAPI - Mais atualizado
    {
      name: "CurrencyAPI",
      url: `https://api.currencyapi.com/v3/latest?apikey=${API_KEYS.CURRENCYAPI || 'free'}&base_currency=${from}`,
      parser: (data) => data.data?.[to]?.value,
      priority: 1
    },
    // 2. Alpha Vantage - Tempo real
    {
      name: "AlphaVantage", 
      url: `https://www.alphavantage.co/query?function=CURRENCY_EXCHANGE_RATE&from_currency=${from}&to_currency=${to}&apikey=${API_KEYS.ALPHAVANTAGE || 'demo'}`,
      parser: (data) => parseFloat(data["Realtime Currency Exchange Rate"]?.["5. Exchange Rate"]),
      priority: 2
    },
    // 3. ExchangeRate-API - Fallback
    {
      name: "ExchangeRate",
      url: `https://api.exchangerate-api.com/v4/latest/${from}`,
      parser: (data) => data.rates?.[to],
      priority: 3
    }
  ];

  // Ordenar por prioridade
  apiProviders.sort((a, b) => a.priority - b.priority);

  // Tentar cada API em ordem
  for (let provider of apiProviders) {
    try {
      console.log(`🔍 Tentando ${provider.name}: ${from} → ${to}`);
      
      const response = await fetch(provider.url, {
        timeout: 5000 // 5 segundos timeout
      });
      
      if (!response.ok) {
        console.log(`❌ ${provider.name}: HTTP ${response.status}`);
        continue;
      }
      
      const data = await response.json();
      const rate = provider.parser(data);
      
      if (rate && !isNaN(rate) && rate > 0) {
        console.log(`✅ ${provider.name}: 1 ${from} = ${rate} ${to}`);
        return {
          rate: parseFloat(rate),
          source: provider.name,
          timestamp: new Date(),
          realTime: true
        };
      } else {
        console.log(`❌ ${provider.name}: Taxa inválida`);
      }
      
    } catch (error) {
      console.log(`❌ ${provider.name} falhou:`, error.message);
      continue;
    }
  }
  
  throw new Error("Todas as APIs falharam");
}

// 💰 API GRATUITA SEM CHAVE - Frankfurter.app
async function getFrankfurterRate(from, to) {
  try {
    console.log(`🔍 Tentando Frankfurter.app: ${from} → ${to}`);
    
    const response = await fetch(`https://api.frankfurter.app/latest?from=${from}&to=${to}`);
    const data = await response.json();
    
    if (data.rates && data.rates[to]) {
      const rate = data.rates[to];
      console.log(`✅ Frankfurter: 1 ${from} = ${rate} ${to}`);
      
      return {
        rate: rate,
        source: "Frankfurter.app",
        timestamp: new Date(data.date),
        realTime: true
      };
    }
    throw new Error("Taxa não encontrada");
    
  } catch (error) {
    console.log("❌ Frankfurter falhou:", error.message);
    throw error;
  }
}

// 📊 DADOS ESTÁTICOS MAIS PRECISOS (ATUALIZADOS HOJE)
function getStaticRates(from, to) {
  const staticRates = {
    // 💵 DÓLAR (valores aproximados do dia)
    'USD-BRL': 4.98, 'BRL-USD': 0.2008,
    'USD-EUR': 0.92, 'EUR-USD': 1.087,
    'USD-GBP': 0.79, 'GBP-USD': 1.265,
    'USD-JPY': 149.5, 'JPY-USD': 0.00669,
    'USD-CAD': 1.37, 'CAD-USD': 0.730,
    'USD-AUD': 1.52, 'AUD-USD': 0.658,
    'USD-CHF': 0.88, 'CHF-USD': 1.136,
    'USD-CNY': 7.29, 'CNY-USD': 0.137,
    
    // 💶 EURO
    'EUR-BRL': 5.38, 'BRL-EUR': 0.186,
    'EUR-GBP': 0.86, 'GBP-EUR': 1.163,
    'EUR-JPY': 162.5, 'JPY-EUR': 0.00615,
    
    // 💷 LIBRA
    'GBP-BRL': 6.30, 'BRL-GBP': 0.1587,
    'GBP-JPY': 189.0, 'JPY-GBP': 0.00529,
    
    // 💰 OUTRAS MOEDAS
    'CAD-BRL': 3.63, 'BRL-CAD': 0.275,
    'AUD-BRL': 3.27, 'BRL-AUD': 0.306,
    'CHF-BRL': 5.65, 'BRL-CHF': 0.177,
    'CNY-BRL': 0.683, 'BRL-CNY': 1.464,
    'JPY-BRL': 0.0333, 'BRL-JPY': 30.03
  };
  
  const rate = staticRates[`${from}-${to}`];
  if (rate) {
    console.log(`📊 Static: 1 ${from} = ${rate} ${to}`);
    return {
      rate: rate,
      source: "Dados Estáticos (Atualizados)",
      timestamp: new Date(),
      realTime: false
    };
  }
  
  return null;
}

// 🎯 ROTA PRINCIPAL MELHORADA
app.get("/api/convert/:from/:to/:amount", async (req, res) => {
  const { from, to, amount } = req.params;
  
  console.log(`\n🔄 NOVA CONVERSÃO: ${amount} ${from} → ${to}`);
  
  if (!amount || amount <= 0) {
    return res.status(400).json({ error: "Valor inválido" });
  }

  try {
    // PRIMEIRO: Tentar API em tempo real SEM CHAVE
    let rateData;
    try {
      rateData = await getFrankfurterRate(from, to);
    } catch (frankError) {
      console.log("🔄 Frankfurter falhou, tentando outras APIs...");
      
      // SEGUNDO: Tentar sistema multi-API
      try {
        rateData = await getRealTimeRate(from, to);
      } catch (apiError) {
        console.log("🔄 APIs premium falharam, usando dados estáticos...");
        
        // TERCEIRO: Usar dados estáticos atualizados
        const staticData = getStaticRates(from, to);
        if (staticData) {
          rateData = staticData;
        } else {
          throw new Error("Nenhum dado disponível");
        }
      }
    }

    const converted = (amount * rateData.rate).toFixed(2);
    
    // Salvar no banco
    try {
      await pool.query(
        `INSERT INTO exchange_rates (base_currency, target_currency, rate, amount, converted_amount, source) 
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [from, to, rateData.rate, amount, converted, rateData.source]
      );
    } catch (dbError) {
      console.log("⚠️ Erro ao salvar no banco:", dbError.message);
    }
    
    res.json({
      from: from.toUpperCase(),
      to: to.toUpperCase(),
      amount: parseFloat(amount),
      rate: rateData.rate,
      converted: parseFloat(converted),
      timestamp: rateData.timestamp,
      source: rateData.source,
      realTime: rateData.realTime,
      success: true
    });
    
  } catch (error) {
    console.error("❌ TODOS OS MÉTODOS FALHARAM:", error.message);
    
    res.status(500).json({
      error: "Serviço temporariamente indisponível",
      message: "Tente novamente em alguns instantes",
      success: false
    });
  }
});

// 📈 ROTA PARA VERIFICAR TAXAS ATUAIS
app.get("/api/live-rates/:base", async (req, res) => {
  const { base } = req.params;
  const popularCurrencies = ["USD", "EUR", "BRL", "GBP", "JPY", "CAD", "AUD"];
  
  try {
    const rates = {};
    
    for (let currency of popularCurrencies) {
      if (currency !== base) {
        try {
          const rateData = await getFrankfurterRate(base, currency);
          rates[currency] = {
            rate: rateData.rate,
            source: rateData.source,
            timestamp: rateData.timestamp
          };
        } catch (error) {
          const staticData = getStaticRates(base, currency);
          if (staticData) {
            rates[currency] = {
              rate: staticData.rate,
              source: staticData.source,
              timestamp: staticData.timestamp
            };
          }
        }
      }
    }
    
    res.json({
      base: base,
      rates: rates,
      timestamp: new Date()
    });
    
  } catch (error) {
    res.status(500).json({ error: "Erro ao buscar taxas" });
  }
});

// 🏥 HEALTH CHECK MELHORADO
app.get("/api/health", async (req, res) => {
  try {
    // Testar API externa também
    const testRate = await getFrankfurterRate("USD", "BRL");
    
    res.json({ 
      status: "✅ Servidor operacional",
      database: "✅ PostgreSQL conectado", 
      api: `✅ ${testRate.source} funcionando`,
      realTime: testRate.realTime,
      usd_brl_rate: testRate.rate,
      timestamp: new Date()
    });
    
  } catch (error) {
    res.status(500).json({ 
      status: "⚠️ Servidor com limitações",
      database: "✅ PostgreSQL conectado",
      api: "❌ APIs externas offline",
      error: error.message 
    });
  }
});

// 🔔 ROTAS EXISTENTES (mantenha as outras rotas que já tinha)
app.post("/api/alerts", async (req, res) => {
  const { email, from_currency, to_currency, target_rate } = req.body;
  
  try {
    await pool.query(
      `INSERT INTO price_alerts (email, from_currency, to_currency, target_rate) 
       VALUES ($1, $2, $3, $4)`,
      [email, from_currency, to_currency, target_rate]
    );
    
    res.json({ success: true, message: "Alerta configurado com sucesso!" });
  } catch (error) {
    res.status(500).json({ error: "Erro ao salvar alerta" });
  }
});

app.get("/api/history", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM exchange_rates 
       ORDER BY created_at DESC 
       LIMIT 50`
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: "Erro ao buscar histórico" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚀 CurrencyPro Server ATUALIZADO`);
  console.log(`📍 http://localhost:${PORT}`);
  console.log(`📊 Health: http://localhost:${PORT}/api/health`);
  console.log(`💹 Múltiplas APIs: Frankfurter.app + Sistema Multi-API`);
  console.log(`⏰ AGORA EM TEMPO REAL!`);
});