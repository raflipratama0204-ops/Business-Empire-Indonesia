// Business Empire: RichMan - Core Game Engine (Consolidated Distribution)
// --- BEGIN js/modules/core.js ---
// Business Empire: RichMan - Core Game Engine
class GameEngine {
  constructor() {
    this.state = this.getDefaultState();
    this.stockPrices = {};
    this.cryptoPrices = {};
    this.commodityPrices = {};
    this.stockHistories = {};
    this.cryptoHistories = {};
    this.commodityHistories = {};
    this.activeTab = 'home';
    this.businessView = 'owned'; // 'owned' | 'catalog' | 'detail'
    this.selectedBizId = null;
    this.detailSubTab = 'active'; // 'active' | 'buy' | 'warehouse'
    this.pendingFoundSectorId = null;
    this.pendingFoundSubtypeId = null;
    this.investSubTab = 'stocks';
    this.stockView = 'portfolio'; // 'portfolio' | 'market'
    this.cryptoView = 'portfolio'; // 'portfolio' | 'market'
    this.propertyView = 'portfolio'; // 'portfolio' | 'catalog'
    this.luxuryView = 'owned'; // 'owned' | 'catalog'
    this.realEstateFilter = 'all';
    this.luxuryFilter = 'all';
    this.speed = 1;
    this.subTickTimer = 0;
    this.intervalId = null;
    this.bankDetailId = null;
    this.stockDetailSymbol = null;
    this.cryptoDetailSymbol = null;
    this.commodityDetailSymbol = null;
    this.commodityOrderType = 'LONG'; // 'LONG' | 'SHORT'
    this.commodityOrderLeverage = 5;
    this.lastMarketTickTime = Date.now();
    this.selectedBusinessGroupId = null; // Filter id grup bisnis (null = semua)
    this.pendingRenameBizId = null;
    this.pendingAssignGroupBizId = null;
  }

  getDefaultState() {
    return {
      cash: GAME_CONFIG.STARTING_CASH,
      clickLevel: 1,
      totalEarnedLifetime: GAME_CONFIG.STARTING_CASH,
      stats: {
        stockTradingProfit: 0,      // Keuntungan trading saham (capital gain)
        cryptoTradingProfit: 0,     // Keuntungan trading kripto (capital gain)
        commodityTradingProfit: 0,  // Keuntungan trading komoditas (Long/Short)
        dividendsEarned: 0,         // Pendapatan dividen saham
        businessEarnings: 0,        // Pendapatan operasional bisnis
        rentalEarnings: 0           // Pendapatan sewa properti
      },
      gameHours: 0,
      businesses: [], // Array of business instances
      businessGroups: [], // [ { id, name, icon, createdAt } ]
      stocks: {},     // { [symbol]: { shares: 0, totalCost: 0 } }
      crypto: {},     // { [symbol]: { amount: 0, totalCost: 0 } }
      commodityPositions: [], // [ { id, symbol, type: 'LONG'|'SHORT', entryPrice, margin, leverage, openedAt } ]
      properties: {}, // { [id]: count }
      luxury: [],     // [ id ]
      residenceLevel: 0, // 0 = Belum membeli residence
      foundation: {
        founded: false,
        name: '',
        foundedAt: null,
        totalDonated: 0,
        totalFunded: 0,
        fundingCount: 0,
        fundingCounts: {},
        causes: { education: 0, health: 0, environment: 0, disaster: 0 },
        donationHistory: []
      },
      taxes: {
        business: { unpaid: 0, deadline: null, suspended: false, totalPaidLifetime: 0, totalAutoPaidLifetime: 0 },
        property: { unpaid: 0, deadline: null, suspended: false, totalPaidLifetime: 0, totalAutoPaidLifetime: 0 },
        stocks:   { unpaid: 0, deadline: null, suspended: false, totalPaidLifetime: 0, totalAutoPaidLifetime: 0 }
      },
      lastSaved: Date.now()
    };
  }

  init() {
    this.initMarkets();
    this.loadGame();
    this.setupEventListeners();
    this.startLoop();
    this.switchTab(this.activeTab);
    this.checkOfflineEarnings();
  }

  initMarkets() {
    STOCKS_CATALOG.forEach(stock => {
      this.stockPrices[stock.symbol] = stock.basePrice;
      this.stockHistories[stock.symbol] = [stock.basePrice];
      for (let i = 0; i < 15; i++) {
        const change = (Math.random() - 0.49) * stock.volatility * stock.basePrice;
        const newP = Math.max(stock.basePrice * 0.4, this.stockHistories[stock.symbol][0] + change);
        this.stockHistories[stock.symbol].unshift(Math.round(newP));
      }
      this.stockPrices[stock.symbol] = this.stockHistories[stock.symbol][this.stockHistories[stock.symbol].length - 1];
    });

    CRYPTO_CATALOG.forEach(coin => {
      this.cryptoPrices[coin.symbol] = coin.basePrice;
      this.cryptoHistories[coin.symbol] = [coin.basePrice];
      for (let i = 0; i < 15; i++) {
        const change = (Math.random() - 0.49) * coin.volatility * coin.basePrice;
        const newP = Math.max(coin.basePrice * 0.2, this.cryptoHistories[coin.symbol][0] + change);
        this.cryptoHistories[coin.symbol].unshift(Math.round(newP));
      }
      this.cryptoPrices[coin.symbol] = this.cryptoHistories[coin.symbol][this.cryptoHistories[coin.symbol].length - 1];
    });

    if (typeof COMMODITIES_CATALOG !== 'undefined') {
      COMMODITIES_CATALOG.forEach(comm => {
        this.commodityPrices[comm.symbol] = comm.basePrice;
        this.commodityHistories[comm.symbol] = [comm.basePrice];
        for (let i = 0; i < 15; i++) {
          const change = (Math.random() - 0.49) * comm.volatility * comm.basePrice;
          const newP = Math.max(comm.basePrice * 0.3, this.commodityHistories[comm.symbol][0] + change);
          this.commodityHistories[comm.symbol].unshift(Math.round(newP));
        }
        this.commodityPrices[comm.symbol] = this.commodityHistories[comm.symbol][this.commodityHistories[comm.symbol].length - 1];
      });
    }
  }

  doClickWork(event) {
    const baseReward = GAME_CONFIG.STARTING_CLICK_REWARD;
    const reward = Math.round(baseReward * Math.pow(1.3, this.state.clickLevel - 1));
    this.state.cash += reward;
    this.state.totalEarnedLifetime += reward;
    window.sound.playCash();

    // Floating text particle above button
    const btn = document.getElementById('hustle-click-btn');
    const appContainer = document.getElementById('app-container');
    if (btn && appContainer) {
      const btnRect = btn.getBoundingClientRect();
      const appRect = appContainer.getBoundingClientRect();
      const floatEl = document.createElement('div');
      floatEl.className = 'floating-click-reward';
      floatEl.innerText = `+${this.formatCompact(reward)}`;
      
      const posX = (btnRect.left + btnRect.width / 2) - appRect.left;
      const posY = btnRect.top - appRect.top - 6;
      floatEl.style.left = `${posX}px`;
      floatEl.style.top = `${posY}px`;

      appContainer.appendChild(floatEl);
      setTimeout(() => floatEl.remove(), 750);
    }

    this.showToast(`Kerja Selesai! +${this.formatCompact(reward)}`, 'success');
    this.renderHeader();
  }

  upgradeClickWork() {
    const cost = Math.round(150000 * Math.pow(1.65, this.state.clickLevel - 1));
    if (this.state.cash < cost) {
      window.sound.playError();
      this.showToast('Uang tidak cukup untuk upgrade keterampilan!', 'error');
      return;
    }
    this.state.cash -= cost;
    this.state.clickLevel += 1;
    window.sound.playUpgrade();
    this.showToast(`Keterampilan Freelance Naik ke Level ${this.state.clickLevel}!`, 'info');
    this.render();
  }

  startLoop() {
    if (this.intervalId) clearInterval(this.intervalId);
    this.intervalId = setInterval(() => {
      this.tick();
    }, GAME_CONFIG.TICK_INTERVAL_MS);
  }

  tick() {
    this.subTickTimer += this.speed;

    // Otomatis ubah harga saham, kripto, ataupun komoditas setiap 1 menit (60 detik) dunia nyata
    const now = Date.now();
    if (!this.lastMarketTickTime) this.lastMarketTickTime = now;
    const elapsedMarketSec = Math.floor((now - this.lastMarketTickTime) / 1000);

    if (elapsedMarketSec >= 60) {
      this.lastMarketTickTime = now;
      this.simulateMarketTick(true);
      if (this.activeTab === 'invest') {
        this.renderInvestments();
      }
      if (typeof this.updateOpenMarketModal === 'function') {
        this.updateOpenMarketModal();
      }
    }

    if (typeof this.updateMarketCountdown === 'function') {
      this.updateMarketCountdown(Math.max(0, 60 - elapsedMarketSec));
    }

    // Cek Penyelesaian Proyek Upgrade Bisnis & Konstruksi Garasi / Gudang (Real-World Timer)
    if (Array.isArray(this.state.businesses)) {
      const now = Date.now();
      let hasCompletedUpgrade = false;
      this.state.businesses.forEach(biz => {
        // 1. Proyek Upgrade Bisnis Umum
        if (biz.upgradeInProgress && now >= biz.upgradeEndTime) {
          biz.upgradeInProgress = false;
          biz.level = biz.upgradeTargetLevel || (biz.level + 1);
          delete biz.upgradeStartTime;
          delete biz.upgradeEndTime;
          delete biz.upgradeTargetLevel;
          hasCompletedUpgrade = true;

          window.sound.playUpgrade();
          this.showToast(`🎉 Proyek ekspansi "${biz.name}" selesai! Kini resmi beroperasi di Level ${biz.level}!`, 'success');
        }

        // 2. Proyek Perluasan Garasi Armada (Taksi & Logistik)
        if (biz.garageUpgradeInProgress && now >= biz.garageUpgradeEndTime) {
          biz.garageUpgradeInProgress = false;
          const isTaxi = biz.sectorId === 'taxi';
          biz.parkingCapacity = biz.garageUpgradeTargetCapacity || ((biz.parkingCapacity || (isTaxi ? 10 : 8)) + (biz.garageUpgradeAddedSlots || (isTaxi ? 5 : 4)));
          delete biz.garageUpgradeStartTime;
          delete biz.garageUpgradeEndTime;
          delete biz.garageUpgradeAddedSlots;
          delete biz.garageUpgradeTargetCapacity;
          hasCompletedUpgrade = true;

          window.sound.playUpgrade();
          this.showToast(`🎉 Konstruksi perluasan garasi "${biz.name}" selesai! Kapasitas baru: ${biz.parkingCapacity} unit armada!`, 'success');
        }

        // 3. Proyek Ekspansi Fasilitas & Slot Gudang (Logistik)
        if (biz.warehouseUpgradeInProgress && now >= biz.warehouseUpgradeEndTime) {
          biz.warehouseUpgradeInProgress = false;
          biz.warehouseLevel = biz.warehouseUpgradeTargetLevel || ((biz.warehouseLevel || 1) + 1);
          biz.warehouseCapacity = biz.warehouseLevel;
          delete biz.warehouseUpgradeStartTime;
          delete biz.warehouseUpgradeEndTime;
          delete biz.warehouseUpgradeTargetLevel;
          hasCompletedUpgrade = true;

          window.sound.playUpgrade();
          this.showToast(`🎉 Konstruksi ekspansi gudang "${biz.name}" selesai! Kini mencapai Level ${biz.warehouseLevel} dengan total ${biz.warehouseCapacity} slot mitra!`, 'success');
        }

        // 4. Proyek Renovasi Kantor & Workstation (Software House)
        if (biz.officeUpgradeInProgress && now >= biz.officeUpgradeEndTime) {
          biz.officeUpgradeInProgress = false;
          biz.workstations = biz.officeUpgradeTargetWorkstations || ((biz.workstations || 15) + (biz.officeUpgradeAddedWorkstations || 15));
          delete biz.officeUpgradeType;
          delete biz.officeUpgradeStartTime;
          delete biz.officeUpgradeEndTime;
          delete biz.officeUpgradeAddedWorkstations;
          delete biz.officeUpgradeTargetWorkstations;
          hasCompletedUpgrade = true;

          window.sound.playUpgrade();
          this.showToast(`🎉 Renovasi kantor "${biz.name}" selesai! Kapasitas baru: ${biz.workstations} workstation!`, 'success');
        }

        // 5. Penyelesaian Proyek Software House
        if (biz.activeProject && !biz.activeProject.completed && now >= biz.activeProject.endTime) {
          biz.activeProject.completed = true;
          hasCompletedUpgrade = true;

          window.sound.playUpgrade();
          const pName = biz.activeProject.name || this.getProjectName(biz.activeProject.projectId);
          this.showToast(`🎉 Proyek software "${pName}" telah rampung dikerjakan tim! Segera klaim honor sebesar ${this.formatMoney(biz.activeProject.reward)}!`, 'success');
        }

        // 6a. Penyelesaian Contract Signing Sewa Bandara (Belum Launch Flight)
        if (biz.sectorId === 'airline' && biz.airportSignings && typeof biz.airportSignings === 'object') {
          Object.entries(biz.airportSignings).forEach(([apId, signing]) => {
            if (signing && now >= signing.endTime) {
              delete biz.airportSignings[apId];
              if (!biz.rentedAirports) biz.rentedAirports = {};
              if (!biz.rentedAirports[apId]) {
                biz.rentedAirports[apId] = {
                  rentedAt: now,
                  launched: false,
                  assignedPlaneIds: []
                };
              }
              hasCompletedUpgrade = true;
              const ap = typeof AIRLINE_AIRPORTS_CATALOG !== 'undefined'
                ? AIRLINE_AIRPORTS_CATALOG.find(a => a.id === apId)
                : null;
              window.sound.playUpgrade();
              this.showToast(
                `📜 Contract Signing bandara ${ap ? `${ap.name} (${ap.code})` : apId} selesai! Lakukan Launch Flight untuk mulai meraih pendapatan.`,
                'success'
              );
            }
          });
        }

        // 6b. Penyelesaian Waktu Maintenance Hangar Pesawat Maskapai
        if (biz.sectorId === 'airline' && Array.isArray(biz.planes)) {
          biz.planes.forEach(p => {
            if (p.maintenanceInProgress && now >= p.maintenanceInProgress.endTime) {
              const model = typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined'
                ? AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === p.modelId)
                : null;
              const maxHours = (model && model.maintenanceIntervalHours) || 20;
              p.maintenanceInProgress = null;
              p.isGrounded = false;
              p.airworthyHoursLeft = maxHours;
              hasCompletedUpgrade = true;

              window.sound.playUpgrade();
              this.showToast(
                `✅ Maintenance ${model ? model.name : 'Pesawat'} (${biz.name}) selesai! Pesawat kembali laik terbang.`,
                'success'
              );
            }
          });
        }

        // 7. Penandatanganan Kontrak Pasokan Migas & Tambang Mineral
        if (biz.contractSigningInProgress && now >= biz.contractSigningInProgress.endTime) {
          if (!biz.contracts) biz.contracts = [];
          const contractId = biz.contractSigningInProgress.contractId;
          if (!biz.contracts.includes(contractId)) {
            biz.contracts.push(contractId);
          }
          
          let partnerName = 'Mitra Korporasi';
          let revText = '';
          if (biz.sectorId === 'oil') {
            const cDef = typeof OIL_CONTRACTS_CATALOG !== 'undefined' ? OIL_CONTRACTS_CATALOG.find(c => c.id === contractId) : null;
            if (cDef) {
              partnerName = `${cDef.partner} (${cDef.title})`;
              revText = `+${this.formatCompact(cDef.revenuePerHour)}/jam`;
            }
          } else if (biz.sectorId === 'mining') {
            const cDef = typeof MINING_CONTRACTS_CATALOG !== 'undefined' ? MINING_CONTRACTS_CATALOG.find(c => c.id === contractId) : null;
            if (cDef) {
              partnerName = `${cDef.partner} (${cDef.title})`;
              revText = `+${this.formatCompact(cDef.revenuePerHour)}/jam`;
            }
          }
          biz.contractSigningInProgress = null;
          hasCompletedUpgrade = true;

          window.sound.playUpgrade();
          this.showToast(`🎉 Kontrak Pasokan Strategis dengan ${partnerName} Resmi Diteken! Pendapatan pasokan ${revText} kini mengalir.`, 'success');
        }

        // 8. Perizinan & Ekspansi Anak Usaha Sekuritas Bank
        if (biz.sectorId === 'bank' && biz.securities) {
          if (biz.securities.foundingInProgress && now >= biz.securities.foundingInProgress.endTime) {
            biz.securities.active = true;
            biz.securities.level = 1;
            biz.securities.foundingInProgress = null;
            hasCompletedUpgrade = true;

            window.sound.playUpgrade();
            this.showToast(`🎉 Izin OJK & BEI Disetujui! Anak Usaha Sekuritas "${biz.name}" kini resmi beroperasi!`, 'success');
          }
          if (biz.securities.upgradeInProgress && now >= biz.securities.upgradeInProgress.endTime) {
            biz.securities.level = biz.securities.upgradeInProgress.targetLevel || ((biz.securities.level || 1) + 1);
            biz.securities.upgradeInProgress = null;
            hasCompletedUpgrade = true;

            window.sound.playUpgrade();
            this.showToast(`📈 Ekspansi Anak Usaha Sekuritas "${biz.name}" selesai! Kini mencapai Level ${biz.securities.level}!`, 'success');
          }
        }
      });

      if (hasCompletedUpgrade) {
        this.saveGame();
        this.render();
      } else {
        this.updateLiveUpgradeTimers();
      }
    }

    // Akumulasi pendapatan real-time berbasis jam dunia nyata (3.600 detik = 1 jam)
    // Diperbarui setiap 5 detik agar responsif dan dinamis berbasis jam dunia asli
    if (this.subTickTimer >= 5) {
      const secondsToPass = this.subTickTimer;
      this.subTickTimer = 0;
      const hoursToPass = secondsToPass / GAME_CONFIG.GAME_HOUR_SECONDS;
      this.processInGameHours(hoursToPass);
    }

    // Cek Jatuh Tempo Pajak Mandiri (Term 72 Jam Waktu Nyata)
    if (this.state.taxes) {
      const now = Date.now();
      let taxStateChanged = false;

      // 1. Cek tunggakan pajak masing-masing bisnis
      if (Array.isArray(this.state.businesses)) {
        this.state.businesses.forEach(biz => {
          const t = this.getBusinessTax(biz);
          if (t && t.unpaid > 0 && t.deadline && now >= t.deadline && !t.suspended) {
            t.suspended = true;
            taxStateChanged = true;
            this.showToast(`🚨 SANKSI KANTOR PAJAK (DJP): Batas waktu jatuh tempo 72 jam terlampaui! Operasional & pendapatan bisnis "${biz.name}" resmi DIBEKUKAN hingga tunggakan dilunasi!`, 'error');
          }
        });
      }

      // 2. Cek tunggakan pajak sewa properti & dividen saham
      ['property', 'stocks'].forEach(sec => {
        const t = this.state.taxes[sec];
        if (t && t.unpaid > 0 && t.deadline && now >= t.deadline && !t.suspended) {
          t.suspended = true;
          taxStateChanged = true;
          const secName = sec === 'property' ? 'Sewa Properti' : 'Dividen Saham';
          this.showToast(`🚨 SANKSI KANTOR PAJAK (DJP): Batas waktu jatuh tempo 72 jam terlampaui! Seluruh pendapatan sektor ${secName} resmi DIBEKUKAN hingga tunggakan dilunasi!`, 'error');
        }
      });

      if (taxStateChanged) {
        this.saveGame();
        this.render();
      } else {
        this.updateLiveTaxTimers();
      }
    }

    this.renderHeader();
  }

  updateLiveUpgradeTimers() {
    const now = Date.now();
    document.querySelectorAll('[data-biz-timer]').forEach(el => {
      const endTime = parseInt(el.getAttribute('data-biz-timer'), 10);
      if (isNaN(endTime)) return;
      const remSec = Math.max(0, Math.ceil((endTime - now) / 1000));
      const hours = Math.floor(remSec / 3600);
      const mins = Math.floor((remSec % 3600) / 60);
      const secs = remSec % 60;
      if (hours > 0) {
        el.textContent = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      } else {
        el.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      }
    });

    document.querySelectorAll('[data-biz-progress]').forEach(el => {
      const startTime = parseInt(el.getAttribute('data-biz-start') || el.getAttribute('data-start-time'), 10);
      const endTime = parseInt(el.getAttribute('data-biz-end') || el.getAttribute('data-end-time'), 10);
      if (isNaN(startTime) || isNaN(endTime) || endTime <= startTime) return;
      const progress = Math.min(100, Math.max(0, ((now - startTime) / (endTime - startTime)) * 100));
      el.style.width = `${progress}%`;
    });

    document.querySelectorAll('[data-plane-airworthy]').forEach(el => {
      const bizId = el.getAttribute('data-biz-id');
      const planeId = el.getAttribute('data-plane-id');
      const biz = (this.state.businesses || []).find(b => b.instanceId === bizId);
      const plane = biz && (biz.planes || []).find(p => p.id === planeId);
      if (!plane) return;
      const model = typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined' ? AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === plane.modelId) : null;
      const maxH = (model && model.maintenanceIntervalHours) || 20;
      const leftH = typeof plane.airworthyHoursLeft === 'number' ? plane.airworthyHoursLeft : maxH;
      el.textContent = `${leftH.toFixed(1)} / ${maxH} Jam`;
    });

    document.querySelectorAll('[data-plane-airworthy-bar]').forEach(el => {
      const bizId = el.getAttribute('data-biz-id');
      const planeId = el.getAttribute('data-plane-id');
      const biz = (this.state.businesses || []).find(b => b.instanceId === bizId);
      const plane = biz && (biz.planes || []).find(p => p.id === planeId);
      if (!plane) return;
      const model = typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined' ? AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === plane.modelId) : null;
      const maxH = (model && model.maintenanceIntervalHours) || 20;
      const leftH = typeof plane.airworthyHoursLeft === 'number' ? plane.airworthyHoursLeft : maxH;
      const pct = Math.max(0, Math.min(100, (leftH / maxH) * 100));
      el.style.width = `${pct}%`;
    });
  }

  skipHour() {
    this.processInGameHours(1);
    this.simulateMarketTick(true);
    window.sound.playClick();
    this.showToast('Waktu dimajukan 1 Jam!', 'info');
    this.render();
  }

  setSpeed(s) {
    this.speed = s;
    window.sound.playClick();
    this.renderHeader();
  }

  processInGameHours(hours) {
    this.state.gameHours += hours;

    const threshold = (GAME_CONFIG.TAX_CONFIG && GAME_CONFIG.TAX_CONFIG.MANDATORY_THRESHOLD) || 25000000;
    const rate = (GAME_CONFIG.TAX_CONFIG && GAME_CONFIG.TAX_CONFIG.RATE) || 0.05;
    const termMs = ((GAME_CONFIG.TAX_CONFIG && GAME_CONFIG.TAX_CONFIG.TERM_SECONDS_REAL) || 259200) * 1000;

    // 1. Akumulasi Pendapatan & Pajak Per Bisnis Individual
    let netBiz = 0;
    if (Array.isArray(this.state.businesses)) {
      this.state.businesses.forEach(biz => {
        const raw = this.calculateSingleBusinessRevenue(biz);
        const taxObj = this.getBusinessTax(biz);

        let singleNet = 0;
        if (taxObj.suspended) {
          singleNet = 0; // Sanksi suspensi DJP: omzet dibekukan
        } else if (raw > 0) {
          if (raw >= threshold) {
            // Wajib bayar mandiri (5%) dengan tenggat 72 jam
            const taxDue = Math.round(raw * rate * hours);
            taxObj.unpaid = (taxObj.unpaid || 0) + taxDue;
            if (!taxObj.deadline) {
              taxObj.deadline = Date.now() + termMs;
            }
            singleNet = raw * hours;
          } else {
            // Pemula: Otomatis potong 5%
            const taxDeducted = Math.round(raw * rate * hours);
            taxObj.totalAutoPaidLifetime = (taxObj.totalAutoPaidLifetime || 0) + taxDeducted;
            singleNet = (raw * hours) - taxDeducted;
          }
        } else if (raw < 0) {
          singleNet = raw * hours;
        }

        biz.allTimeEarnings = (biz.allTimeEarnings || 0) + singleNet;
        netBiz += singleNet;
      });
    }

    // 2. Pajak Portofolio Saham (Dividen)
    let rawStocks = 0;
    for (const [sym, st] of Object.entries(this.state.stocks)) {
      const cat = STOCKS_CATALOG.find(x => x.symbol === sym);
      const pr = this.stockPrices[sym] || (cat ? cat.basePrice : 0);
      if (st.shares > 0 && cat && cat.dividendYieldHourly) {
        rawStocks += Math.round(st.shares * pr * cat.dividendYieldHourly);
      }
    }

    const taxStock = this.state.taxes.stocks;
    let netStocks = 0;
    if (taxStock && !taxStock.suspended) {
      if (rawStocks >= threshold) {
        const taxDue = Math.round(rawStocks * rate * hours);
        taxStock.unpaid = (taxStock.unpaid || 0) + taxDue;
        if (!taxStock.deadline) {
          taxStock.deadline = Date.now() + termMs;
        }
        netStocks = rawStocks * hours;
      } else if (rawStocks > 0) {
        const taxDeducted = Math.round(rawStocks * rate * hours);
        taxStock.totalAutoPaidLifetime = (taxStock.totalAutoPaidLifetime || 0) + taxDeducted;
        netStocks = (rawStocks * hours) - taxDeducted;
      }
    }

    // 3. Pajak Sewa Properti
    let rawProp = 0;
    for (const [id, val] of Object.entries(this.state.properties)) {
      const prop = REAL_ESTATE_CATALOG.find(x => x.id === id);
      const count = typeof val === 'number' ? val : (val ? val.count : 0);
      if (prop && count > 0) {
        let singleRent = prop.hourlyRent;
        if (typeof val === 'object') {
          if (val.furnished) singleRent += prop.furnishedBonus;
          if (val.internet) singleRent += prop.internetBonus;
          const condMultiplier = 0.5 + ((val.condition || 100) / 100) * 0.5;
          singleRent = Math.round(singleRent * condMultiplier);
        }
        rawProp += singleRent * count;
      }
    }

    const taxProp = this.state.taxes.property;
    let netProp = 0;
    if (taxProp && !taxProp.suspended) {
      if (rawProp >= threshold) {
        const taxDue = Math.round(rawProp * rate * hours);
        taxProp.unpaid = (taxProp.unpaid || 0) + taxDue;
        if (!taxProp.deadline) {
          taxProp.deadline = Date.now() + termMs;
        }
        netProp = rawProp * hours;
      } else if (rawProp > 0) {
        const taxDeducted = Math.round(rawProp * rate * hours);
        taxProp.totalAutoPaidLifetime = (taxProp.totalAutoPaidLifetime || 0) + taxDeducted;
        netProp = (rawProp * hours) - taxDeducted;
      }
    }

    // Akumulasi statistik pendapatan spesifik per sektor
    if (!this.state.stats) {
      this.state.stats = { stockTradingProfit: 0, cryptoTradingProfit: 0, dividendsEarned: 0, businessEarnings: 0, rentalEarnings: 0 };
    }
    if (netBiz > 0) this.state.stats.businessEarnings = (this.state.stats.businessEarnings || 0) + netBiz;
    if (netStocks > 0) this.state.stats.dividendsEarned = (this.state.stats.dividendsEarned || 0) + netStocks;
    if (netProp > 0) this.state.stats.rentalEarnings = (this.state.stats.rentalEarnings || 0) + netProp;

    const earnings = (netBiz + netStocks + netProp);

    if (earnings !== 0) {
      this.state.cash += earnings;
      if (earnings > 0) {
        this.state.totalEarnedLifetime += earnings;
      }
    }

    // Update Fleet KM Mileage for Taksi & Logistik with Auto-Retire on Max KM
    if (Array.isArray(this.state.businesses)) {
      this.state.businesses.forEach(biz => {
        if (biz.vehicles) {
          let retiredCount = 0;
          biz.vehicles = biz.vehicles.filter(v => {
            const cat = TAXI_FLEET_VEHICLES.find(x => x.id === v.modelId);
            if (!cat) return false;
            v.km += (180 + Math.random() * 120) * hours;
            if (v.km >= cat.maxKm) {
              retiredCount++;
              return false; // Auto-retire: langsung pensiun & keluar dari armada
            }
            return true;
          });
          if (retiredCount > 0) {
            this.showToast(`⚠️ ${retiredCount} unit armada taksi (${biz.name}) telah mencapai batas KM maksimal dan otomatis pensiun! Silakan beli armada baru di showroom.`, 'warning');
          }
        }
        if (biz.trucks) {
          let retiredCount = 0;
          biz.trucks = biz.trucks.filter(t => {
            const cat = LOGISTICS_FLEET_VEHICLES.find(x => x.id === t.modelId);
            if (!cat) return false;
            t.km += (220 + Math.random() * 140) * hours;
            if (t.km >= cat.maxKm) {
              retiredCount++;
              return false; // Auto-retire: langsung pensiun & keluar dari garasi
            }
            return true;
          });
          if (retiredCount > 0) {
            this.showToast(`⚠️ ${retiredCount} unit truk logistik (${biz.name}) telah mencapai batas KM maksimal dan otomatis pensiun! Slot garasi kini kosong.`, 'warning');
          }
        }

        // Pertumbuhan organik simpanan nasabah bank komersial (DPK)
        if (biz.sectorId === 'bank') {
          if (typeof biz.customerDeposits !== 'number') {
            biz.customerDeposits = 1500000000;
          }
          const hourlyRate = this.getBankDepositGrowthRate(biz);
          const reqDep = this.getBankRequiredCustomerDeposits(biz.level || 1);
          if (biz.customerDeposits < reqDep) {
            const variance = 0.95 + (Math.random() * 0.1);
            const growth = Math.round(hourlyRate * hours * variance);
            biz.customerDeposits = Math.min(reqDep, biz.customerDeposits + growth);
          }
        }

        // Pertumbuhan organik dana investor eksternal (LP AUM) Hedge Fund
        if (biz.sectorId === 'hedge_fund') {
          if (typeof biz.investorAum !== 'number') {
            biz.investorAum = 25000000000;
          }
          if (typeof biz.ownCapital !== 'number') {
            biz.ownCapital = 15000000000;
          }
          const hourlyAumRate = this.getHedgeFundAumGrowthRate(biz);
          const reqAum = this.getHedgeFundRequiredAum(biz.level || 1);
          const totalAum = biz.ownCapital + biz.investorAum;
          if (biz.acceptingInvestors !== false && totalAum < reqAum) {
            const variance = 0.92 + (Math.random() * 0.16);
            const growth = Math.round(hourlyAumRate * hours * variance);
            const room = reqAum - totalAum;
            biz.investorAum += Math.min(room, growth);
          }
        }

        // Pemeliharaan & Pengurangan Jam Terbang Armada Pesawat Maskapai Penerbangan
        if (biz.sectorId === 'airline' && Array.isArray(biz.planes) && biz.planes.length > 0) {
          let newlyGroundedCount = 0;
          let autoPaidFail = false;

          biz.planes.forEach(p => {
            const model = typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined'
              ? AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === p.modelId)
              : null;
            const maxHours = (model && model.maintenanceIntervalHours) || 20;
            if (typeof p.airworthyHoursLeft !== 'number') {
              p.airworthyHoursLeft = maxHours;
            }

            if (p.isGrounded || p.maintenanceInProgress) return;

            p.airworthyHoursLeft = Math.max(0, p.airworthyHoursLeft - hours);

            if (biz.autoMaintenance !== false) {
              const planeMaintCost = ((model && model.maintenanceCost) || 0) * hours;
              if (planeMaintCost > 0) {
                if (this.state.cash >= planeMaintCost) {
                  this.state.cash -= planeMaintCost;
                  if (p.airworthyHoursLeft <= 0) {
                    p.airworthyHoursLeft = maxHours;
                  }
                } else {
                  p.isGrounded = true;
                  autoPaidFail = true;
                  newlyGroundedCount++;
                }
              }
            } else if (p.airworthyHoursLeft <= 0) {
              p.airworthyHoursLeft = 0;
              p.isGrounded = true;
              newlyGroundedCount++;
            }
          });

          if (newlyGroundedCount > 0) {
            if (autoPaidFail) {
              this.showToast(`🚨 Saldo kas tidak cukup membayar auto-maintenance armada (${biz.name})! ${newlyGroundedCount} pesawat di-grounded.`, 'error');
            } else {
              this.showToast(`⚠️ ${newlyGroundedCount} pesawat (${biz.name}) mencapai batas waktu maintenance berkala dan otomatis Grounded! Lakukan servis di tab Kelaikan.`, 'warning');
            }
            if (this.businessView === 'detail' && this.selectedBizId === biz.instanceId) {
              this.renderBusinessDetail(biz.instanceId);
            }
          }
        }
      });
    }

    // Degradasi kondisi fisik properti seiring waktu (-0.15% per jam game)
    for (const [id, val] of Object.entries(this.state.properties)) {
      const pData = this.getPropertyData(id);
      if (pData.count > 0 && pData.condition > 40) {
        pData.condition = Math.max(40, pData.condition - (0.15 * hours));
      }
    }

    if (!this.lastAutoSaveTime || Date.now() - this.lastAutoSaveTime >= 15000) {
      this.lastAutoSaveTime = Date.now();
      this.saveGame();
    }
  }

  checkOfflineEarnings() {
    const now = Date.now();
    // Periksa penyelesaian proyek upgrade selama offline
    if (Array.isArray(this.state.businesses)) {
      this.state.businesses.forEach(biz => {
        if (biz.upgradeInProgress && now >= biz.upgradeEndTime) {
          biz.upgradeInProgress = false;
          biz.level = biz.upgradeTargetLevel || (biz.level + 1);
          delete biz.upgradeStartTime;
          delete biz.upgradeEndTime;
          delete biz.upgradeTargetLevel;
        }
        if (biz.garageUpgradeInProgress && now >= biz.garageUpgradeEndTime) {
          biz.garageUpgradeInProgress = false;
          const isTaxi = biz.sectorId === 'taxi';
          biz.parkingCapacity = biz.garageUpgradeTargetCapacity || ((biz.parkingCapacity || (isTaxi ? 10 : 8)) + (biz.garageUpgradeAddedSlots || (isTaxi ? 5 : 4)));
          delete biz.garageUpgradeStartTime;
          delete biz.garageUpgradeEndTime;
          delete biz.garageUpgradeAddedSlots;
          delete biz.garageUpgradeTargetCapacity;
        }
        if (biz.warehouseUpgradeInProgress && now >= biz.warehouseUpgradeEndTime) {
          biz.warehouseUpgradeInProgress = false;
          biz.warehouseLevel = biz.warehouseUpgradeTargetLevel || ((biz.warehouseLevel || 1) + 1);
          biz.warehouseCapacity = biz.warehouseLevel;
          delete biz.warehouseUpgradeStartTime;
          delete biz.warehouseUpgradeEndTime;
          delete biz.warehouseUpgradeTargetLevel;
        }
        if (biz.officeUpgradeInProgress && now >= biz.officeUpgradeEndTime) {
          biz.officeUpgradeInProgress = false;
          biz.workstations = biz.officeUpgradeTargetWorkstations || ((biz.workstations || 15) + (biz.officeUpgradeAddedWorkstations || 15));
          delete biz.officeUpgradeType;
          delete biz.officeUpgradeStartTime;
          delete biz.officeUpgradeEndTime;
          delete biz.officeUpgradeAddedWorkstations;
          delete biz.officeUpgradeTargetWorkstations;
        }
        if (biz.activeProject && !biz.activeProject.completed && now >= biz.activeProject.endTime) {
          biz.activeProject.completed = true;
        }
        if (biz.sectorId === 'airline' && biz.airportSignings && typeof biz.airportSignings === 'object') {
          Object.entries(biz.airportSignings).forEach(([apId, signing]) => {
            if (signing && now >= signing.endTime) {
              delete biz.airportSignings[apId];
              if (!biz.rentedAirports) biz.rentedAirports = {};
              if (!biz.rentedAirports[apId]) {
                biz.rentedAirports[apId] = {
                  rentedAt: now,
                  launched: false,
                  assignedPlaneIds: []
                };
              }
            }
          });
        }
        if (biz.sectorId === 'airline' && Array.isArray(biz.planes)) {
          biz.planes.forEach(p => {
            if (p.maintenanceInProgress && now >= p.maintenanceInProgress.endTime) {
              const model = typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined'
                ? AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === p.modelId)
                : null;
              p.maintenanceInProgress = null;
              p.isGrounded = false;
              p.airworthyHoursLeft = (model && model.maintenanceIntervalHours) || 20;
            }
          });
        }
        if (biz.contractSigningInProgress && now >= biz.contractSigningInProgress.endTime) {
          if (!biz.contracts) biz.contracts = [];
          const contractId = biz.contractSigningInProgress.contractId;
          if (!biz.contracts.includes(contractId)) {
            biz.contracts.push(contractId);
          }
          biz.contractSigningInProgress = null;
        }
        if (biz.sectorId === 'bank' && biz.securities) {
          if (biz.securities.foundingInProgress && now >= biz.securities.foundingInProgress.endTime) {
            biz.securities.active = true;
            biz.securities.level = 1;
            biz.securities.foundingInProgress = null;
          }
          if (biz.securities.upgradeInProgress && now >= biz.securities.upgradeInProgress.endTime) {
            biz.securities.level = biz.securities.upgradeInProgress.targetLevel || ((biz.securities.level || 1) + 1);
            biz.securities.upgradeInProgress = null;
          }
        }
      });
    }

    // Periksa suspensi pajak jika tenggat waktu 72 jam dunia nyata terlewati saat offline
    if (this.state.taxes) {
      if (Array.isArray(this.state.businesses)) {
        this.state.businesses.forEach(biz => {
          const t = this.getBusinessTax(biz);
          if (t && t.unpaid > 0 && t.deadline && now >= t.deadline) {
            t.suspended = true;
          }
        });
      }
      ['property', 'stocks'].forEach(sec => {
        const t = this.state.taxes[sec];
        if (t && t.unpaid > 0 && t.deadline && now >= t.deadline) {
          t.suspended = true;
        }
      });
    }

    const lastSaved = this.state.lastSaved;
    if (!lastSaved) return;

    const elapsedMs = now - lastSaved;
    const hourMs = GAME_CONFIG.GAME_HOUR_SECONDS * 1000;
    const elapsedRealHours = elapsedMs / hourMs;

    if (elapsedRealHours >= 0.05) {
      const cappedHours = Math.min(GAME_CONFIG.OFFLINE_MAX_HOURS, elapsedRealHours);

      // Pertumbuhan organik simpanan nasabah bank komersial selama offline
      if (Array.isArray(this.state.businesses) && cappedHours > 0) {
        this.state.businesses.forEach(biz => {
          if (biz.vehicles) {
            biz.vehicles = biz.vehicles.filter(v => {
              const cat = TAXI_FLEET_VEHICLES.find(x => x.id === v.modelId);
              if (!cat) return false;
              v.km += 240 * cappedHours;
              return v.km < cat.maxKm;
            });
          }
          if (biz.trucks) {
            biz.trucks = biz.trucks.filter(t => {
              const cat = LOGISTICS_FLEET_VEHICLES.find(x => x.id === t.modelId);
              if (!cat) return false;
              t.km += 290 * cappedHours;
              return t.km < cat.maxKm;
            });
          }
          if (biz.sectorId === 'bank') {
            if (typeof biz.customerDeposits !== 'number') {
              biz.customerDeposits = 1500000000;
            }
            const reqDep = this.getBankRequiredCustomerDeposits(biz.level || 1);
            if (biz.customerDeposits < reqDep) {
              const hourlyRate = this.getBankDepositGrowthRate(biz);
              const offlineGrowth = Math.round(hourlyRate * cappedHours);
              biz.customerDeposits = Math.min(reqDep, biz.customerDeposits + offlineGrowth);
            }
          }
          if (biz.sectorId === 'hedge_fund') {
            if (typeof biz.investorAum !== 'number') {
              biz.investorAum = 25000000000;
            }
            if (typeof biz.ownCapital !== 'number') {
              biz.ownCapital = 15000000000;
            }
            const reqAum = this.getHedgeFundRequiredAum(biz.level || 1);
            const totalAum = biz.ownCapital + biz.investorAum;
            if (biz.acceptingInvestors !== false && totalAum < reqAum) {
              const hourlyAumRate = this.getHedgeFundAumGrowthRate(biz);
              const offlineGrowth = Math.round(hourlyAumRate * cappedHours);
              const room = reqAum - totalAum;
              biz.investorAum += Math.min(room, offlineGrowth);
            }
          }
          if (biz.sectorId === 'airline' && Array.isArray(biz.planes)) {
            biz.planes.forEach(p => {
              const model = typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined'
                ? AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === p.modelId)
                : null;
              const maxHours = (model && model.maintenanceIntervalHours) || 20;
              if (typeof p.airworthyHoursLeft !== 'number') p.airworthyHoursLeft = maxHours;
              if (p.isGrounded || p.maintenanceInProgress) return;
              const left = p.airworthyHoursLeft - cappedHours;
              if (biz.autoMaintenance !== false) {
                const maintCost = ((model && model.maintenanceCost) || 0) * cappedHours;
                if (this.state.cash >= maintCost) {
                  this.state.cash -= maintCost;
                  p.airworthyHoursLeft = left <= 0 ? (maxHours - (Math.abs(left) % maxHours)) : left;
                } else {
                  p.airworthyHoursLeft = Math.max(0, left);
                  p.isGrounded = true;
                }
              } else {
                p.airworthyHoursLeft = Math.max(0, left);
                if (p.airworthyHoursLeft <= 0) {
                  p.isGrounded = true;
                }
              }
            });
          }

          // Akumulasi pendapatan masing-masing bisnis selama offline
          const raw = this.calculateSingleBusinessRevenue(biz);
          const t = this.getBusinessTax(biz);
          if (!t.suspended && raw > 0) {
            const bizEarned = Math.round(raw * cappedHours);
            biz.allTimeEarnings = (biz.allTimeEarnings || 0) + bizEarned;
          }
        });
      }

      // Degradasi kondisi fisik properti selama offline
      if (this.state.properties && cappedHours > 0) {
        for (const [id] of Object.entries(this.state.properties)) {
          const pData = this.getPropertyData(id);
          if (pData.count > 0 && pData.condition > 40) {
            pData.condition = Math.max(40, pData.condition - (0.15 * cappedHours));
          }
        }
      }

      const hourlyIncome = this.calculateHourlyIncome();
      const offlineEarnings = Math.round(hourlyIncome * cappedHours);

      if (offlineEarnings > 0) {
        this.state.cash += offlineEarnings;
        this.state.totalEarnedLifetime += offlineEarnings;

        if (!this.state.stats) {
          this.state.stats = { stockTradingProfit: 0, cryptoTradingProfit: 0, dividendsEarned: 0, businessEarnings: 0, rentalEarnings: 0 };
        }
        const { rawBiz, rawStocks, rawProp } = this.getSectorRevenueBreakdown();
        const totalRaw = rawBiz + rawStocks + rawProp;
        if (totalRaw > 0) {
          this.state.stats.businessEarnings = (this.state.stats.businessEarnings || 0) + Math.round(offlineEarnings * (rawBiz / totalRaw));
          this.state.stats.dividendsEarned = (this.state.stats.dividendsEarned || 0) + Math.round(offlineEarnings * (rawStocks / totalRaw));
          this.state.stats.rentalEarnings = (this.state.stats.rentalEarnings || 0) + Math.round(offlineEarnings * (rawProp / totalRaw));
        }

        const displayHours = Math.max(1, Math.round(cappedHours));
        this.showOfflineModal(displayHours, offlineEarnings);
      }
    }
  }

  showOfflineModal(hours, amount) {
    const modal = document.getElementById('offline-modal');
    if (!modal) return;
    document.getElementById('offline-hours-text').innerText = `${hours} Jam Game`;
    document.getElementById('offline-earned-text').innerText = `+${this.formatMoney(amount)}`;
    modal.classList.remove('hidden');
    window.sound.playUpgrade();
  }

  closeOfflineModal() {
    const modal = document.getElementById('offline-modal');
    if (modal) modal.classList.add('hidden');
    this.saveGame();
    this.render();
  }

  saveGame() {
    this.state.lastSaved = Date.now();
    try {
      localStorage.setItem((GAME_CONFIG.SAVE_KEY || 'BUSINESS_EMPIRE_GAME_DATA'), JSON.stringify(this.state));
    } catch (e) {
      console.error('Failed to save to localStorage', e);
    }
  }

  loadGame() {
    try {
      const raw = localStorage.getItem((GAME_CONFIG.SAVE_KEY || 'BUSINESS_EMPIRE_GAME_DATA'));
      if (raw) {
        const parsed = JSON.parse(raw);
        this.state = Object.assign(this.getDefaultState(), parsed);
        if (!Array.isArray(this.state.businessGroups)) {
          this.state.businessGroups = [];
        }
        if (!this.state.foundation || typeof this.state.foundation !== 'object') {
          this.state.foundation = {
            founded: false,
            name: '',
            foundedAt: null,
            totalDonated: 0,
            totalFunded: 0,
            fundingCount: 0,
            fundingCounts: {},
            causes: { education: 0, health: 0, environment: 0, disaster: 0 },
            donationHistory: []
          };
        } else {
          if (typeof this.state.foundation.totalFunded !== 'number') this.state.foundation.totalFunded = 0;
          if (typeof this.state.foundation.fundingCount !== 'number') this.state.foundation.fundingCount = 0;
          if (!this.state.foundation.fundingCounts || typeof this.state.foundation.fundingCounts !== 'object') {
            this.state.foundation.fundingCounts = {};
          }
          if (!this.state.foundation.causes || typeof this.state.foundation.causes !== 'object') {
            this.state.foundation.causes = { education: 0, health: 0, environment: 0, disaster: 0 };
          }
          if (!Array.isArray(this.state.foundation.donationHistory)) {
            this.state.foundation.donationHistory = [];
          }
        }
        // Migrasi armada taksi legacy veh_sedan -> veh_vios
        if (Array.isArray(this.state.businesses)) {
          this.state.businesses.forEach(biz => {
            if (biz.vehicles) {
              biz.vehicles.forEach(v => {
                if (v.modelId === 'veh_sedan') v.modelId = 'veh_vios';
              });
            }
            if (biz.sectorId === 'logistics') {
              if (!biz.warehouseLevel) {
                biz.warehouseLevel = Math.min(10, Math.max(biz.warehouseCapacity || 1, (biz.tenants || []).length || 1, 1));
              }
              biz.warehouseCapacity = biz.warehouseLevel;
            }
            if (biz.sectorId === 'tech') {
              biz.workstations = biz.workstations || 15;
              biz.employees = biz.employees || { dev: 4, lead: 1, designer: 4, tester: 2 };
            }
          });
        }

        // Migrasi jika format businesses lama (object)
        if (this.state.businesses && !Array.isArray(this.state.businesses)) {
          const oldMap = this.state.businesses;
          this.state.businesses = [];
          for (const [key, val] of Object.entries(oldMap)) {
            if (val && val.level > 0) {
              const secId = key === 'commercial_bank' ? 'bank' : (key === 'oil_corp' ? 'oil' : (key === 'mining_corp' ? 'mining' : (key === 'taxi_fleet' ? 'taxi' : (key === 'logistics_cargo' ? 'logistics' : 'retail'))));
              const sector = BUSINESS_SECTORS.find(s => s.sectorId === secId) || BUSINESS_SECTORS[0];
              this.state.businesses.push({
                instanceId: 'biz_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
                sectorId: secId,
                subTypeId: secId === 'retail' ? 'small' : null,
                name: sector.name,
                level: val.level || 1,
                parkingCapacity: secId === 'taxi' ? 10 : (secId === 'logistics' ? 8 : 0),
                vehicles: secId === 'taxi' ? [{ id: 'v_' + Date.now(), modelId: 'veh_sedan', km: 2500 }] : [],
                trucks: secId === 'logistics' ? [{ id: 't_' + Date.now(), modelId: 'trk_pickup', km: 3500 }] : [],
                warehouseCapacity: secId === 'logistics' ? 2 : 0,
                tenants: secId === 'logistics' ? ['tenant_ecommerce'] : [],
                vault: val.vault || 2000000000,
                depositRate: val.depositRate || 5.0,
                creditRate: val.creditRate || 11.5
              });
            }
          }
        }
        // Migrasi format properties jika data lama masih primitif
        if (this.state.properties) {
          for (const [key, val] of Object.entries(this.state.properties)) {
            if (typeof val === 'number') {
              this.state.properties[key] = { count: val, furnished: false, internet: false, condition: 100 };
            } else if (val && typeof val === 'object') {
              if (val.condition === undefined) val.condition = 100;
              if (val.furnished === undefined) val.furnished = false;
              if (val.internet === undefined) val.internet = false;
              if (val.count === undefined) val.count = 0;
            }
          }
        }

        // Inisialisasi customerDeposits untuk bisnis bank jika belum ada
        if (Array.isArray(this.state.businesses)) {
          this.state.businesses.forEach(biz => {
            if (biz.sectorId === 'bank') {
              if (biz.customerDeposits === undefined || biz.customerDeposits === null) {
                biz.customerDeposits = Math.max(1500000000, Math.round((biz.vault || 2000000000) * (biz.level || 1) * 1.2));
              }
              if (!biz.securities) {
                biz.securities = { active: false, level: 0, foundingInProgress: null, upgradeInProgress: null };
              }
            }
            if (biz.sectorId === 'hedge_fund') {
              if (typeof biz.ownCapital !== 'number') biz.ownCapital = 15000000000;
              if (typeof biz.investorAum !== 'number') biz.investorAum = 25000000000;
              if (!biz.strategyId) biz.strategyId = 'arbitrage';
              if (typeof biz.marketAlpha !== 'number') biz.marketAlpha = 1.0;
              if (typeof biz.acceptingInvestors !== 'boolean') biz.acceptingInvestors = true;
            }
            if (biz.sectorId === 'airline') {
              if (!Array.isArray(biz.planes) || biz.planes.length === 0) {
                biz.planes = [
                  { id: 'plane_' + Date.now(), modelId: 'jet_embraer_195', isGrounded: false, airworthyHoursLeft: 16, maintenanceInProgress: null }
                ];
              } else {
                biz.planes.forEach(p => {
                  const m = typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined'
                    ? AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === p.modelId)
                    : null;
                  const maxH = (m && m.maintenanceIntervalHours) || 20;
                  if (typeof p.airworthyHoursLeft !== 'number') p.airworthyHoursLeft = maxH;
                  if (p.maintenanceInProgress === undefined) p.maintenanceInProgress = null;
                });
              }
              if (!Array.isArray(biz.unlockedContinents)) biz.unlockedContinents = [];
              if (!biz.rentedAirports || typeof biz.rentedAirports !== 'object') biz.rentedAirports = {};
              if (typeof biz.internationalLicense !== 'boolean') biz.internationalLicense = false;
              if (!biz.internationalRoutes || typeof biz.internationalRoutes !== 'object') biz.internationalRoutes = {};
              if (!biz.airportSignings || typeof biz.airportSignings !== 'object') biz.airportSignings = {};
              if (!biz.selectedContinentId) biz.selectedContinentId = 'asia';

              // Migrasi rute legacy ke sistem benua & bandara baru jika ada
              if (Array.isArray(biz.routes) && biz.routes.length > 0 && Object.keys(biz.rentedAirports).length === 0) {
                const legacyMap = {
                  route_sin: 'ap_sin',
                  route_kul: 'ap_kul',
                  route_bkk: 'ap_bkk',
                  route_hnd: 'ap_hnd',
                  route_syd: 'ap_mel',
                  route_dxb: 'ap_auh',
                  route_lhr: 'ap_cdg',
                  route_jfk: 'ap_ord'
                };
                biz.routes.forEach(oldId => {
                  const mappedApId = legacyMap[oldId];
                  const ap = mappedApId && typeof AIRLINE_AIRPORTS_CATALOG !== 'undefined'
                    ? AIRLINE_AIRPORTS_CATALOG.find(a => a.id === mappedApId)
                    : null;
                  if (ap) {
                    if (!biz.unlockedContinents.includes(ap.continentId)) {
                      biz.unlockedContinents.push(ap.continentId);
                    }
                    biz.rentedAirports[ap.id] = {
                      rentedAt: Date.now(),
                      launched: false,
                      assignedPlaneIds: []
                    };
                  }
                });
              }
              if (biz.autoMaintenance === undefined) {
                biz.autoMaintenance = true;
              }
            }
            if (biz.sectorId === 'oil') {
              if (!Array.isArray(biz.facilities) || biz.facilities.length === 0) {
                biz.facilities = [{ id: 'oil_pumpjack', count: 1 }];
              }
              if (!Array.isArray(biz.contracts)) {
                biz.contracts = [];
              }
            }
            if (biz.sectorId === 'mining') {
              if (!Array.isArray(biz.facilities) || biz.facilities.length === 0) {
                biz.facilities = [{ id: 'mining_excavator_fleet', count: 1 }];
              }
              if (!Array.isArray(biz.contracts)) {
                biz.contracts = [];
              }
            }

            // Inisialisasi allTimeEarnings & tax per bisnis
            if (biz.allTimeEarnings === undefined) {
              biz.allTimeEarnings = 0;
            }
            if (!biz.tax) {
              biz.tax = { unpaid: 0, deadline: null, suspended: false, totalPaidLifetime: 0, totalAutoPaidLifetime: 0 };
            }
          });

          // Migrasi pajak bisnis lama jika ada tunggakan
          if (this.state.taxes?.business?.unpaid > 0 && this.state.businesses.length > 0) {
            const firstBiz = this.state.businesses[0];
            if (!firstBiz.tax.unpaid) {
              firstBiz.tax.unpaid = this.state.taxes.business.unpaid;
              firstBiz.tax.deadline = this.state.taxes.business.deadline;
              firstBiz.tax.suspended = this.state.taxes.business.suspended;
            }
            this.state.taxes.business.unpaid = 0;
          }
        }

        // Bersihkan sisa koin kripto desimal mikro/debu (< 0.00001) yang tertinggal setelah penjualan
        if (this.state.crypto) {
          for (const sym of Object.keys(this.state.crypto)) {
            const cr = this.state.crypto[sym];
            if (cr && cr.amount <= 0.00001) {
              cr.amount = 0;
              cr.totalCost = 0;
            }
          }
        }

        // Validasi format taxes untuk kompatibilitas data lama
        if (!this.state.taxes) {
          this.state.taxes = {
            business: { unpaid: 0, deadline: null, suspended: false, totalPaidLifetime: 0, totalAutoPaidLifetime: 0 },
            property: { unpaid: 0, deadline: null, suspended: false, totalPaidLifetime: 0, totalAutoPaidLifetime: 0 },
            stocks:   { unpaid: 0, deadline: null, suspended: false, totalPaidLifetime: 0, totalAutoPaidLifetime: 0 }
          };
        } else {
          ['business', 'property', 'stocks'].forEach(k => {
            if (!this.state.taxes[k]) {
              this.state.taxes[k] = { unpaid: 0, deadline: null, suspended: false, totalPaidLifetime: 0, totalAutoPaidLifetime: 0 };
            }
          });
        }

        // Inisialisasi posisi komoditas jika belum ada
        if (!Array.isArray(this.state.commodityPositions)) {
          this.state.commodityPositions = [];
        }

        // Validasi kepemilikan residence (0 = belum membeli)
        if (typeof this.state.residenceLevel !== 'number' || this.state.residenceLevel < 0) {
          this.state.residenceLevel = 0;
        }

        // Validasi & inisialisasi stats pendapatan terpisah
        if (!this.state.stats) {
          this.state.stats = {
            stockTradingProfit: 0,
            cryptoTradingProfit: 0,
            commodityTradingProfit: 0,
            dividendsEarned: 0,
            businessEarnings: 0,
            rentalEarnings: 0
          };
        } else {
          if (typeof this.state.stats.stockTradingProfit !== 'number') this.state.stats.stockTradingProfit = 0;
          if (typeof this.state.stats.cryptoTradingProfit !== 'number') this.state.stats.cryptoTradingProfit = 0;
          if (typeof this.state.stats.commodityTradingProfit !== 'number') this.state.stats.commodityTradingProfit = 0;
          if (typeof this.state.stats.dividendsEarned !== 'number') this.state.stats.dividendsEarned = 0;
          if (typeof this.state.stats.businessEarnings !== 'number') this.state.stats.businessEarnings = 0;
          if (typeof this.state.stats.rentalEarnings !== 'number') this.state.stats.rentalEarnings = 0;
        }
      }
    } catch (e) {
      console.warn('Failed to parse saved game data, using defaults', e);
    }
  }

  resetGame() {
    if (confirm('Apakah Anda yakin ingin me-reset seluruh kerajaan bisnis dan mulai dari awal lagi?')) {
      localStorage.removeItem((GAME_CONFIG.SAVE_KEY || 'BUSINESS_EMPIRE_GAME_DATA'));
      this.state = this.getDefaultState();
      this.initMarkets();
      this.saveGame();
      this.showOwnedBusinesses();
      this.render();
      window.sound.playCash();
      this.showToast('Kerajaan bisnis telah di-reset ke modal awal!', 'info');
    }
  }

  setupEventListeners() {
    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tab = btn.getAttribute('data-tab');
        this.switchTab(tab);
        window.sound.playClick();
      });
    });

    const hustleBtn = document.getElementById('hustle-click-btn');
    if (hustleBtn) {
      hustleBtn.addEventListener('click', (e) => this.doClickWork(e));
    }

    window.addEventListener('click', (e) => {
      if (e.target.classList.contains('modal-backdrop')) {
        e.target.classList.add('hidden');
      }
    });
  }

  switchTab(tabName) {
    this.activeTab = tabName;
    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
      const isCurrent = btn.getAttribute('data-tab') === tabName;
      if (btn.getAttribute('data-tab') === 'home') {
        if (isCurrent) {
          btn.classList.add('active-home');
        } else {
          btn.classList.remove('active-home');
        }
      } else {
        if (isCurrent) {
          btn.classList.add('text-emerald-400', 'border-emerald-500');
          btn.classList.remove('text-slate-400', 'border-transparent');
        } else {
          btn.classList.remove('text-emerald-400', 'border-emerald-500');
          btn.classList.add('text-slate-400', 'border-transparent');
        }
      }
    });

    // Card Total Kekayaan Bersih HANYA tampil di Tab Beranda (Home)
    const nwCard = document.getElementById('header-networth-card');
    if (nwCard) {
      if (tabName === 'home') {
        nwCard.classList.remove('hidden');
        nwCard.classList.remove('view-transition');
        void nwCard.offsetWidth;
        nwCard.classList.add('view-transition');
      } else {
        nwCard.classList.add('hidden');
      }
    }

    document.querySelectorAll('.tab-content-panel').forEach(panel => {
      if (panel.id === `tab-${tabName}`) {
        panel.classList.remove('hidden');
        panel.classList.remove('view-transition');
        void panel.offsetWidth;
        panel.classList.add('view-transition');
      } else {
        panel.classList.add('hidden');
      }
    });

    this.render();
  }
}

// --- END js/modules/core.js ---

// --- BEGIN js/utils.js ---
// Business Empire: RichMan - Utility & Formatting Module
Object.assign(GameEngine.prototype, {
  formatMoney(num) {
    if (isNaN(num) || num === null || num === undefined) return 'Rp 0';
    const abs = Math.abs(num);
    const sign = num < 0 ? '-' : '';
    return sign + 'Rp ' + Math.floor(abs).toLocaleString('id-ID');
  },

  formatCompact(num) {
    if (isNaN(num) || num === null || num === undefined) return 'Rp 0';
    const abs = Math.abs(num);
    const sign = num < 0 ? '-' : '';
    if (abs >= 1_000_000_000_000) {
      return sign + 'Rp ' + (abs / 1_000_000_000_000).toFixed(2).replace('.', ',') + ' T';
    }
    if (abs >= 1_000_000_000) {
      return sign + 'Rp ' + (abs / 1_000_000_000).toFixed(2).replace('.', ',') + ' M';
    }
    if (abs >= 1_000_000) {
      return sign + 'Rp ' + (abs / 1_000_000).toFixed(2).replace('.', ',') + ' Jt';
    }
    if (abs >= 1_000) {
      return sign + 'Rp ' + (abs / 1_000).toFixed(1).replace('.', ',') + ' Rb';
    }
    return sign + 'Rp ' + Math.floor(abs).toLocaleString('id-ID');
  },

  formatDuration(seconds) {
    if (seconds < 60) return `${seconds} dtk`;
    const mins = Math.floor(seconds / 60);
    const rem = seconds % 60;
    return rem > 0 ? `${mins} mnt ${rem} dtk` : `${mins} mnt`;
  },

  generateSparkline(history, color) {
    if (!history || history.length < 2) return '';
    const min = Math.min(...history);
    const max = Math.max(...history);
    const range = (max - min) || 1;
    const width = 280;
    const height = 28;

    const points = history.map((val, idx) => {
      const x = (idx / (history.length - 1)) * width;
      const y = height - ((val - min) / range) * (height - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');

    return `
      <svg viewBox="0 0 ${width} ${height}" class="w-full h-full overflow-visible">
        <polyline fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${points}" />
      </svg>
    `;
  },

  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }

    const existingToasts = container.querySelectorAll('.toast');
    existingToasts.forEach(oldToast => {
      oldToast.classList.remove('toast-enter');
      oldToast.classList.add('toast-exit');
      setTimeout(() => oldToast.remove(), 180);
    });

    const toast = document.createElement('div');
    toast.className = `toast toast-enter ${type}`;
    toast.innerHTML = `<span>${message}</span>`;
    container.appendChild(toast);

    this.toastTimer = setTimeout(() => {
      toast.classList.remove('toast-enter');
      toast.classList.add('toast-exit');
      setTimeout(() => toast.remove(), 200);
    }, 2000);
  }
});

// --- END js/utils.js ---

// --- BEGIN js/modules/calculations.js ---
// Business Empire: RichMan - Financial Calculations & Valuations Module
Object.assign(GameEngine.prototype, {
  getCurrentRank() {
    const netWorth = this.calculateNetWorth();
    let current = NET_WORTH_RANKS[0];
    for (const r of NET_WORTH_RANKS) {
      if (netWorth >= r.min) current = r;
    }
    return current;
  },

  calculateNetWorth() {
    let nw = this.state.cash;

    // Businesses & Fleets
    if (Array.isArray(this.state.businesses)) {
      this.state.businesses.forEach(biz => {
        nw += this.calculateBusinessValuation(biz);
      });
    }

    // Stocks
    nw += this.getTotalStockPortfolioValue();

    // Crypto
    for (const [sym, cr] of Object.entries(this.state.crypto)) {
      if (cr.amount > 0.00001 && this.cryptoPrices[sym]) {
        nw += cr.amount * this.cryptoPrices[sym];
      }
    }

    // Real Estate
    for (const [id, propVal] of Object.entries(this.state.properties)) {
      const prop = REAL_ESTATE_CATALOG.find(x => x.id === id);
      const count = typeof propVal === 'number' ? propVal : (propVal ? propVal.count : 0);
      if (prop && count > 0) {
        let singleVal = prop.price;
        if (typeof propVal === 'object') {
          if (propVal.furnished) singleVal += prop.furnitureCost;
          if (propVal.internet) singleVal += prop.internetCost;
        }
        nw += singleVal * count;
      }
    }

    // Luxury
    if (Array.isArray(this.state.luxury)) {
      for (const id of this.state.luxury) {
        const lux = LUXURY_CATALOG.find(x => x.id === id);
        if (lux) nw += lux.price;
      }
    }

    // Residence (Tempat Tinggal Mewah) - hanya dihitung jika sudah dibeli (level >= 1)
    const resLevel = this.state.residenceLevel || 0;
    if (resLevel > 0 && typeof RESIDENCE_TIERS !== 'undefined' && RESIDENCE_TIERS[resLevel - 1]) {
      nw += RESIDENCE_TIERS[resLevel - 1].price || 0;
    }

    // Collections (Koleksi Kemewahan: Koin, Lukisan, Mobil Retro, dsb)
    if (this.state.collections && typeof this.state.collections === 'object' && typeof COLLECTIONS_CATALOG !== 'undefined') {
      for (const [collKey, itemIds] of Object.entries(this.state.collections)) {
        if (Array.isArray(itemIds) && COLLECTIONS_CATALOG[collKey]) {
          itemIds.forEach(itemId => {
            const item = COLLECTIONS_CATALOG[collKey].find(x => x.id === itemId);
            if (item) nw += item.price;
          });
        }
      }
    }

    // Ekuitas Posisi Trading Komoditas (Margin + Floating PnL)
    if (Array.isArray(this.state.commodityPositions)) {
      this.state.commodityPositions.forEach(pos => {
        const curPrice = (this.commodityPrices && this.commodityPrices[pos.symbol]) || pos.entryPrice;
        const priceChange = (curPrice - pos.entryPrice) / pos.entryPrice;
        const pnlRate = (pos.type === 'LONG' ? priceChange : -priceChange) * (pos.leverage || 1);
        const equity = Math.max(0, Math.round(pos.margin * (1 + pnlRate)));
        nw += equity;
      });
    }

    return Math.max(0, nw);
  },

  calculateBusinessValuation(biz) {
    let val = 0;
    const sector = BUSINESS_SECTORS.find(s => s.sectorId === biz.sectorId);
    if (!sector) return 0;

    if (sector.hasSubtypes && biz.subTypeId) {
      const sub = sector.subtypes.find(st => st.id === biz.subTypeId);
      if (sub) val += sub.cost * biz.level;
    } else {
      val += (sector.baseCost || 50000000) * biz.level;
    }

    if (sector.isFleet && biz.vehicles) {
      biz.vehicles.forEach(v => {
        const cat = TAXI_FLEET_VEHICLES.find(x => x.id === v.modelId);
        if (cat) val += cat.cost * Math.max(0.2, 1 - (v.km / cat.maxKm));
      });
      val += (biz.parkingCapacity - 10) * 5000000;
    }

    if (sector.isLogistics && biz.trucks) {
      biz.trucks.forEach(t => {
        const cat = LOGISTICS_FLEET_VEHICLES.find(x => x.id === t.modelId);
        if (cat) val += cat.cost * Math.max(0.2, 1 - (t.km / cat.maxKm));
      });
      val += (biz.warehouseCapacity || 2) * 250000000;
    }

    if (sector.isBank) {
      if (biz.vault) val += biz.vault;
      if (biz.securities && biz.securities.active && typeof BANK_SECURITIES_CONFIG !== 'undefined') {
        let secVal = BANK_SECURITIES_CONFIG.FOUNDING_COST;
        const secLvl = biz.securities.level || 1;
        BANK_SECURITIES_CONFIG.STAGES.forEach(st => {
          if (st.level <= secLvl && st.upgradeCost) secVal += st.upgradeCost * 0.9;
        });
        val += secVal;
      }
    }

    if (sector.isHedgeFund || biz.sectorId === 'hedge_fund') {
      const ownCap = typeof biz.ownCapital === 'number' ? biz.ownCapital : 15000000000;
      const invAum = typeof biz.investorAum === 'number' ? biz.investorAum : 25000000000;
      val += ownCap + Math.round(invAum * 0.15);
    }

    if ((sector.isTech || biz.sectorId === 'tech') && biz.workstations) {
      val += ((biz.workstations || 15) - 15) * 35000000;
      val += (this.getTechTotalEmployees(biz) || 0) * 15000000;
    }

    if ((sector.isAirline || biz.sectorId === 'airline')) {
      if (Array.isArray(biz.planes) && typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined') {
        biz.planes.forEach(p => {
          const model = AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === p.modelId);
          if (model) val += model.price * 0.9;
        });
      }
      if (Array.isArray(biz.unlockedContinents) && typeof AIRLINE_CONTINENTS !== 'undefined') {
        biz.unlockedContinents.forEach(cId => {
          const cont = AIRLINE_CONTINENTS.find(c => c.id === cId);
          if (cont) val += (cont.licenseCost || 0) * 0.8;
        });
      }
      if (biz.rentedAirports && typeof AIRLINE_AIRPORTS_CATALOG !== 'undefined') {
        Object.keys(biz.rentedAirports).forEach(apId => {
          const ap = AIRLINE_AIRPORTS_CATALOG.find(a => a.id === apId);
          if (ap) val += (ap.rentCost || 0) * 0.8;
        });
      }
      if (biz.internationalLicense && typeof AIRLINE_INTERNATIONAL_CONFIG !== 'undefined') {
        val += (AIRLINE_INTERNATIONAL_CONFIG.licenseCost || 0) * 0.85;
      }
    }

    if ((sector.isOil || biz.sectorId === 'oil') && biz.facilities) {
      if (typeof OIL_FACILITIES_CATALOG !== 'undefined') {
        biz.facilities.forEach(f => {
          const cat = OIL_FACILITIES_CATALOG.find(x => x.id === f.id);
          if (cat) val += cat.cost * (f.count || 1) * 0.9;
        });
      }
      if (typeof OIL_CONTRACTS_CATALOG !== 'undefined' && biz.contracts) {
        biz.contracts.forEach(cId => {
          const c = OIL_CONTRACTS_CATALOG.find(x => x.id === cId);
          if (c) val += c.cost * 0.8;
        });
      }
    }

    if ((sector.isMining || biz.sectorId === 'mining') && biz.facilities) {
      if (typeof MINING_FACILITIES_CATALOG !== 'undefined') {
        biz.facilities.forEach(f => {
          const cat = MINING_FACILITIES_CATALOG.find(x => x.id === f.id);
          if (cat) val += cat.cost * (f.count || 1) * 0.9;
        });
      }
      if (typeof MINING_CONTRACTS_CATALOG !== 'undefined' && biz.contracts) {
        biz.contracts.forEach(cId => {
          const c = MINING_CONTRACTS_CATALOG.find(x => x.id === cId);
          if (c) val += c.cost * 0.8;
        });
      }
    }

    return Math.round(val);
  },

  getOilProductionStats(biz) {
    if (!biz) return { totalOilBblPerHour: 0, totalGasBoePerHour: 0, totalContractRevenue: 0, signedContractsCount: 0, totalHourlyRevenue: 0 };

    const facilities = biz.facilities || [];
    const contracts = biz.contracts || [];

    let totalOilBblPerHour = 0;
    let totalGasBoePerHour = 0;

    facilities.forEach(f => {
      const cat = typeof OIL_FACILITIES_CATALOG !== 'undefined' ? OIL_FACILITIES_CATALOG.find(x => x.id === f.id) : null;
      if (cat) {
        totalOilBblPerHour += (cat.oilBblPerHour || 0) * (f.count || 1);
        totalGasBoePerHour += (cat.gasBoePerHour || 0) * (f.count || 1);
      }
    });

    let totalContractRevenue = 0;
    contracts.forEach(cId => {
      const c = typeof OIL_CONTRACTS_CATALOG !== 'undefined' ? OIL_CONTRACTS_CATALOG.find(x => x.id === cId) : null;
      if (c) {
        totalContractRevenue += c.hourlyRevenue || 0;
      }
    });

    const baseRevenue = 1200000000; // Rp 1,2 Miliar starter
    const totalHourlyRevenue = baseRevenue + totalContractRevenue;

    return {
      totalOilBblPerHour,
      totalGasBoePerHour,
      totalContractRevenue,
      signedContractsCount: contracts.length,
      totalHourlyRevenue
    };
  },

  getMiningProductionStats(biz) {
    if (!biz) return { totalNickelTonPerHour: 0, totalGoldKgPerHour: 0, totalContractRevenue: 0, signedContractsCount: 0, totalHourlyRevenue: 0 };

    const facilities = biz.facilities || [];
    const contracts = biz.contracts || [];

    let totalNickelTonPerHour = 0;
    let totalGoldKgPerHour = 0;

    facilities.forEach(f => {
      const cat = typeof MINING_FACILITIES_CATALOG !== 'undefined' ? MINING_FACILITIES_CATALOG.find(x => x.id === f.id) : null;
      if (cat) {
        totalNickelTonPerHour += (cat.nickelTonPerHour || 0) * (f.count || 1);
        totalGoldKgPerHour += (cat.goldKgPerHour || 0) * (f.count || 1);
      }
    });

    let totalContractRevenue = 0;
    contracts.forEach(cId => {
      const c = typeof MINING_CONTRACTS_CATALOG !== 'undefined' ? MINING_CONTRACTS_CATALOG.find(x => x.id === cId) : null;
      if (c) {
        totalContractRevenue += c.hourlyRevenue || 0;
      }
    });

    const baseRevenue = 2500000000; // Rp 2,5 Miliar starter
    const totalHourlyRevenue = baseRevenue + totalContractRevenue;

    return {
      totalNickelTonPerHour,
      totalGoldKgPerHour,
      totalContractRevenue,
      signedContractsCount: contracts.length,
      totalHourlyRevenue
    };
  },

  getAirlineOperatingStats(biz) {
    if (!biz) {
      return {
        totalPlanes: 0,
        operatingPlanesCount: 0,
        groundedPlanesCount: 0,
        inMaintenancePlanesCount: 0,
        unlockedContinentsCount: 0,
        totalContinentsCount: 7,
        rentedAirportsCount: 0,
        totalRentableAirportsCount: 32,
        allContinentsUnlocked: false,
        allAirportsRented: false,
        canBuyInternationalLicense: false,
        internationalLicense: false,
        intlLaunchedCount: 0,
        intlOperatingCount: 0,
        intlGrossRevenue: 0,
        intlRouteDetails: [],
        launchedAirportsCount: 0,
        operatingRoutesCount: 0,
        signingCount: 0,
        totalMaintenanceCost: 0,
        groundedMaintenanceBill: 0,
        grossRevenue: 0,
        netRevenue: 0,
        assignedPlaneIds: new Set(),
        routeDetails: [],
        countryRentedCounts: {}
      };
    }

    const planes = biz.planes || [];
    const unlockedContinents = biz.unlockedContinents || [];
    const rentedAirports = biz.rentedAirports || {};
    const airportSignings = biz.airportSignings || {};

    let totalMaintenanceCost = 0;
    let groundedMaintenanceBill = 0;
    let operatingPlanesCount = 0;
    let groundedPlanesCount = 0;
    let inMaintenancePlanesCount = 0;

    planes.forEach(p => {
      const model = typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined' ? AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === p.modelId) : null;
      const mCost = model ? (model.maintenanceCost || 0) : 0;
      if (p.maintenanceInProgress) {
        inMaintenancePlanesCount++;
      } else if (p.isGrounded) {
        groundedPlanesCount++;
        groundedMaintenanceBill += mCost;
      } else {
        operatingPlanesCount++;
        totalMaintenanceCost += mCost;
      }
    });

    const countryRentedCounts = {};
    const countCountryAirport = (apId) => {
      if (typeof AIRLINE_AIRPORTS_CATALOG === 'undefined') return;
      const ap = AIRLINE_AIRPORTS_CATALOG.find(a => a.id === apId);
      if (ap && !ap.isOriginHub) {
        countryRentedCounts[ap.country] = (countryRentedCounts[ap.country] || 0) + 1;
      }
    };
    Object.keys(rentedAirports).forEach(countCountryAirport);
    Object.keys(airportSignings).forEach(countCountryAirport);

    let grossRevenue = 0;
    let operatingRoutesCount = 0;
    let launchedAirportsCount = 0;
    const assignedPlaneIds = new Set();
    const routeDetails = [];

    Object.entries(rentedAirports).forEach(([apId, apState]) => {
      const airport = typeof AIRLINE_AIRPORTS_CATALOG !== 'undefined' ? AIRLINE_AIRPORTS_CATALOG.find(a => a.id === apId) : null;
      if (!airport || !apState) return;

      const assignedIds = Array.isArray(apState.assignedPlaneIds) ? apState.assignedPlaneIds : [];
      if (apState.launched) {
        launchedAirportsCount++;
        assignedIds.forEach(id => assignedPlaneIds.add(id));

        const assignedPlanes = assignedIds.map(id => planes.find(p => p.id === id)).filter(Boolean);
        const hasAllPlanes = assignedPlanes.length === assignedIds.length && assignedPlanes.length > 0;
        const anyInMaintenance = assignedPlanes.some(p => !!p.maintenanceInProgress);
        const anyGrounded = assignedPlanes.some(p => !!p.isGrounded);

        let isOperating = false;
        let reason = 'flying';
        let rev = 0;

        if (!hasAllPlanes) {
          reason = 'no_plane';
        } else if (anyInMaintenance) {
          reason = 'maintenance';
        } else if (anyGrounded) {
          reason = 'grounded';
        } else {
          isOperating = true;
          rev = airport.hourlyRevenue || 0;
          grossRevenue += rev;
          operatingRoutesCount++;
        }

        routeDetails.push({
          airport,
          apState,
          assignedPlanes,
          isOperating,
          reason,
          revenue: rev
        });
      } else {
        routeDetails.push({
          airport,
          apState,
          assignedPlanes: [],
          isOperating: false,
          reason: 'awaiting_launch',
          revenue: 0
        });
      }
    });

    const intlRoutes = biz.internationalRoutes || {};
    const intlCatalog = typeof AIRLINE_INTERNATIONAL_ROUTES !== 'undefined' ? AIRLINE_INTERNATIONAL_ROUTES : [];
    const intlRouteDetails = [];
    let intlLaunchedCount = 0;
    let intlOperatingCount = 0;
    let intlGrossRevenue = 0;

    if (biz.internationalLicense) {
      intlCatalog.forEach(route => {
        const rState = intlRoutes[route.id];
        if (!rState || !rState.launched) return;
        intlLaunchedCount++;
        const assignedIds = Array.isArray(rState.assignedPlaneIds) ? rState.assignedPlaneIds : [];
        assignedIds.forEach(id => assignedPlaneIds.add(id));

        const assignedPlanes = assignedIds.map(id => planes.find(p => p.id === id)).filter(Boolean);
        const hasAllPlanes = assignedPlanes.length === assignedIds.length && assignedPlanes.length > 0;
        const anyInMaintenance = assignedPlanes.some(p => !!p.maintenanceInProgress);
        const anyGrounded = assignedPlanes.some(p => !!p.isGrounded);

        let isOperating = false;
        let reason = 'flying';
        let rev = 0;

        if (!hasAllPlanes) {
          reason = 'no_plane';
        } else if (anyInMaintenance) {
          reason = 'maintenance';
        } else if (anyGrounded) {
          reason = 'grounded';
        } else {
          isOperating = true;
          rev = route.hourlyRevenue || 0;
          grossRevenue += rev;
          intlGrossRevenue += rev;
          operatingRoutesCount++;
          intlOperatingCount++;
        }

        intlRouteDetails.push({
          route,
          rState,
          assignedPlanes,
          isOperating,
          reason,
          revenue: rev
        });
      });
    }

    const continentsCatalog = typeof AIRLINE_CONTINENTS !== 'undefined' ? AIRLINE_CONTINENTS : [];
    const rentableCatalog = typeof AIRLINE_AIRPORTS_CATALOG !== 'undefined'
      ? AIRLINE_AIRPORTS_CATALOG.filter(a => !a.isOriginHub)
      : [];
    const allContinentsUnlocked = continentsCatalog.length > 0 && continentsCatalog.every(c => unlockedContinents.includes(c.id));
    const allAirportsRented = rentableCatalog.length > 0 && rentableCatalog.every(a => !!rentedAirports[a.id]);
    const canBuyInternationalLicense = !biz.internationalLicense && allContinentsUnlocked && allAirportsRented;

    const netRevenue = Math.max(0, grossRevenue - totalMaintenanceCost);

    return {
      totalPlanes: planes.length,
      operatingPlanesCount,
      groundedPlanesCount,
      inMaintenancePlanesCount,
      unlockedContinentsCount: unlockedContinents.length,
      totalContinentsCount: continentsCatalog.length,
      rentedAirportsCount: Object.keys(rentedAirports).length,
      totalRentableAirportsCount: rentableCatalog.length,
      allContinentsUnlocked,
      allAirportsRented,
      canBuyInternationalLicense,
      internationalLicense: !!biz.internationalLicense,
      intlLaunchedCount,
      intlOperatingCount,
      intlGrossRevenue,
      intlRouteDetails,
      launchedAirportsCount,
      operatingRoutesCount,
      signingCount: Object.keys(airportSignings).length,
      totalMaintenanceCost,
      groundedMaintenanceBill,
      grossRevenue,
      netRevenue: operatingRoutesCount > 0 ? netRevenue : 0,
      assignedPlaneIds,
      routeDetails,
      countryRentedCounts
    };
  },

  getTechTotalEmployees(biz) {
    if (!biz || !biz.employees) return 0;
    return (biz.employees.dev || 0) + (biz.employees.lead || 0) + (biz.employees.designer || 0) + (biz.employees.tester || 0);
  },

  getTechHourlySalaries(biz) {
    if (!biz || !biz.employees) return 0;
    if (typeof TECH_ROLES === 'undefined') return 0;
    let total = 0;
    for (const [roleId, count] of Object.entries(biz.employees)) {
      const r = TECH_ROLES.find(x => x.id === roleId);
      if (r) total += (count || 0) * r.salary;
    }
    return total;
  },

  getSectorRevenueBreakdown() {
    let rawBiz = 0;
    if (Array.isArray(this.state.businesses)) {
      this.state.businesses.forEach(biz => {
        rawBiz += this.calculateSingleBusinessRevenue(biz);
      });
    }

    let rawStocks = 0;
    for (const [sym, st] of Object.entries(this.state.stocks)) {
      if (st.shares > 0 && this.stockPrices[sym]) {
        const stockDef = STOCKS_CATALOG.find(x => x.symbol === sym);
        if (stockDef && stockDef.dividendYieldHourly > 0) {
          const marketVal = st.shares * this.stockPrices[sym];
          rawStocks += Math.round(marketVal * stockDef.dividendYieldHourly);
        }
      }
    }

    let rawProp = 0;
    for (const [id, propVal] of Object.entries(this.state.properties)) {
      const prop = REAL_ESTATE_CATALOG.find(x => x.id === id);
      const count = typeof propVal === 'number' ? propVal : (propVal ? propVal.count : 0);
      if (prop && count > 0) {
        const isFurnished = typeof propVal === 'object' && propVal.furnished;
        const isInternet = typeof propVal === 'object' && propVal.internet;
        const condition = typeof propVal === 'object' && propVal.condition !== undefined ? propVal.condition : 100;

        let multiplier = 1.0;
        if (isFurnished) multiplier += 0.25;
        if (isInternet) multiplier += 0.15;
        const condMultiplier = Math.max(0.4, condition / 100);

        const grossRent = Math.round(prop.hourlyRent * multiplier * condMultiplier * count);
        const maintCost = Math.round((prop.hourlyMaintenance || (prop.hourlyRent * 0.12)) * count);
        rawProp += Math.max(0, grossRent - maintCost);
      }
    }

    return { rawBiz, rawStocks, rawProp };
  },

  calculateHourlyIncome() {
    const { rawBiz, rawStocks, rawProp } = this.getSectorRevenueBreakdown();
    const threshold = (GAME_CONFIG.TAX_CONFIG && GAME_CONFIG.TAX_CONFIG.MANDATORY_THRESHOLD) || 25000000;
    const rate = (GAME_CONFIG.TAX_CONFIG && GAME_CONFIG.TAX_CONFIG.RATE) || 0.05;

    let total = 0;

    // 1. Sektor Bisnis
    if (this.state.taxes && this.state.taxes.business && this.state.taxes.business.suspended) {
      // Disuspend oleh KPP DJP -> Rp 0
    } else {
      if (rawBiz <= 0) {
        total += rawBiz; // Beban rutin (gaji karyawan dll) langsung memotong pendapatan
      } else if (rawBiz < threshold) {
        total += Math.round(rawBiz * (1 - rate)); // Dipotong pajak otomatis 5% (PPh Final UMKM)
      } else {
        total += rawBiz; // Wajib Lapor Mandiri: pemain menerima omzet dan membayar tagihan pajak mandiri
      }
    }

    // 2. Sektor Dividen Saham
    if (this.state.taxes && this.state.taxes.stocks && this.state.taxes.stocks.suspended) {
      // Disuspend oleh KPP DJP -> Rp 0
    } else {
      if (rawStocks < threshold) {
        total += Math.round(rawStocks * (1 - rate)); // Dipotong pajak otomatis 5%
      } else {
        total += rawStocks; // Wajib Lapor Mandiri
      }
    }

    // 3. Sektor Properti
    if (this.state.taxes && this.state.taxes.property && this.state.taxes.property.suspended) {
      // Disuspend oleh KPP DJP -> Rp 0
    } else {
      if (rawProp <= 0) {
        // 0
      } else if (rawProp < threshold) {
        total += Math.round(rawProp * (1 - rate)); // Dipotong pajak otomatis 5%
      } else {
        total += rawProp; // Wajib Lapor Mandiri
      }
    }

    return total;
  },

  calculateSingleBusinessRevenue(biz) {
    const sector = BUSINESS_SECTORS.find(s => s.sectorId === biz.sectorId);
    if (!sector) return 0;

    // 1. Toko & Supermarket
    if (biz.sectorId === 'retail') {
      const sub = sector.subtypes.find(st => st.id === biz.subTypeId) || sector.subtypes[0];
      return Math.round(sub.revenue * Math.pow(1.25, biz.level - 1));
    }

    // 1b. Bisnis Restoran & Kuliner (Keluarga, Bistro, Restoran Mewah)
    if (biz.sectorId === 'restaurant') {
      const sub = sector.subtypes.find(st => st.id === biz.subTypeId) || sector.subtypes[0];
      return Math.round(sub.revenue * Math.pow(1.35, biz.level - 1));
    }

    // 2. Taksi & Ojol (Dihitung dari armada kendaraan aktif)
    if (sector.isFleet) {
      let fleetRev = 0;
      if (biz.vehicles) {
        biz.vehicles.forEach(v => {
          const cat = TAXI_FLEET_VEHICLES.find(x => x.id === v.modelId);
          if (cat && v.km < cat.maxKm) {
            fleetRev += cat.revenue;
          }
        });
      }
      return fleetRev;
    }

    // 3. Fashion Brand (Milestones / Stages Roadmap)
    if (biz.sectorId === 'fashion') {
      const sub = sector.subtypes.find(st => st.id === biz.subTypeId) || sector.subtypes[0];
      const stageIdx = Math.min(biz.level, FASHION_STAGES.length) - 1;
      const stage = FASHION_STAGES[stageIdx] || FASHION_STAGES[0];
      return Math.round(sub.revenue * stage.multiplier);
    }

    // 3b. Jaringan Hotel & Resort Bintang (Dynamic Star Rating + Upgrade Stages)
    if (biz.sectorId === 'hotel') {
      const sub = sector.subtypes.find(st => st.id === biz.subTypeId) || sector.subtypes[0];
      const stages = typeof HOTEL_STAGES !== 'undefined' ? HOTEL_STAGES : [];
      const stageIdx = Math.min(biz.level, stages.length || 6) - 1;
      const stage = stages[stageIdx] || { multiplier: 1.0 };
      return Math.round(sub.revenue * stage.multiplier);
    }

    // 4. Ekspedisi & Pergudangan Logistik
    if (sector.isLogistics) {
      let rev = 0;
      // Truk aktif
      if (biz.trucks) {
        biz.trucks.forEach(t => {
          const cat = LOGISTICS_FLEET_VEHICLES.find(x => x.id === t.modelId);
          if (cat && t.km < cat.maxKm) {
            rev += cat.revenue;
          }
        });
      }
      // Sewa mitra gudang
      if (biz.tenants) {
        biz.tenants.forEach(tenId => {
          const tenant = LOGISTICS_TENANTS_CATALOG.find(x => x.id === tenId);
          if (tenant) rev += tenant.hourlyRent;
        });
      }
      return rev;
    }

    // 5. Bank Komersial (+ Anak Usaha Sekuritas jika aktif)
    if (sector.isBank) {
      return this.calculateBankProfit(biz) + this.calculateBankSecuritiesRevenue(biz);
    }

    // 6. Studio Game & Software House (Beban Rutin Gaji Karyawan)
    if (sector.isTech || biz.sectorId === 'tech') {
      return -this.getTechHourlySalaries(biz);
    }

    // 6b. Perusahaan Hedge Fund Global
    if (sector.isHedgeFund || biz.sectorId === 'hedge_fund') {
      return this.calculateHedgeFundProfit(biz).totalProfit;
    }

    // 7. Maskapai Penerbangan Komersial (Rute Antarnegara & Armada Pesawat)
    if (sector.isAirline || biz.sectorId === 'airline') {
      const stats = this.getAirlineOperatingStats(biz);
      return stats.grossRevenue;
    }

    // 8. Perusahaan Minyak & Gas Bumi (Kontrak Penyaluran Migas)
    if (sector.isOil || biz.sectorId === 'oil') {
      return this.getOilProductionStats(biz).totalHourlyRevenue;
    }

    // 9. Korporasi Tambang Nikel & Emas (Kontrak Suplai Konsentrat Logam)
    if (sector.isMining || biz.sectorId === 'mining') {
      return this.getMiningProductionStats(biz).totalHourlyRevenue;
    }

    // 10. Bisnis Lainnya (Kafe, Space)
    return Math.round((sector.baseRevenue || 0) * Math.pow(1.35, biz.level - 1));
  },

  calculateBankProfit(bankState) {
    const vault = bankState.vault || 0;
    const depRate = bankState.depositRate || 5.0;
    const credRate = bankState.creditRate || 11.5;
    const customerDeposits = this.getBankCustomerDeposits(bankState);

    const creditDemand = Math.max(0.1, 1 - (credRate - 5) / 30);
    const lendableFunds = vault + (customerDeposits * 0.85);
    const customerCredits = lendableFunds * creditDemand * 0.95;

    const creditIncome = customerCredits * (credRate / 100) / 12;
    const depositExpense = customerDeposits * (depRate / 100) / 12;

    return Math.round(creditIncome - depositExpense);
  },

  getTotalStockPortfolioValue() {
    let total = 0;
    if (!this.state || !this.state.stocks) return 0;
    for (const [sym, st] of Object.entries(this.state.stocks)) {
      if (st && st.shares > 0 && this.stockPrices && this.stockPrices[sym]) {
        total += st.shares * this.stockPrices[sym];
      }
    }
    return Math.round(total);
  },

  calculateBankSecuritiesBreakdown(bankState) {
    if (!bankState || !bankState.securities || !bankState.securities.active || typeof BANK_SECURITIES_CONFIG === 'undefined') {
      return { baseFee: 0, dpkFee: 0, stockFee: 0, total: 0, stage: null };
    }
    const secLvl = bankState.securities.level || 1;
    const stage = BANK_SECURITIES_CONFIG.STAGES.find(s => s.level === secLvl) || BANK_SECURITIES_CONFIG.STAGES[0];
    const custDep = this.getBankCustomerDeposits(bankState);
    const stockVal = this.getTotalStockPortfolioValue();

    const baseFee = stage.baseRevenue || 0;
    const dpkFee = Math.round(custDep * (stage.dpkRate || 0));
    const stockFee = Math.round(stockVal * (stage.stockRate || 0));
    const total = baseFee + dpkFee + stockFee;
    return { baseFee, dpkFee, stockFee, total, stage };
  },

  calculateBankSecuritiesRevenue(bankState) {
    return this.calculateBankSecuritiesBreakdown(bankState).total;
  },

  calculateHedgeFundProfit(biz) {
    const ownCapital = typeof biz.ownCapital === 'number' ? biz.ownCapital : 15000000000;
    const investorAum = typeof biz.investorAum === 'number' ? biz.investorAum : 25000000000;
    const totalAum = ownCapital + investorAum;
    const strategies = typeof HEDGE_FUND_STRATEGIES !== 'undefined' ? HEDGE_FUND_STRATEGIES : [];
    const strategy = strategies.find(s => s.id === (biz.strategyId || 'arbitrage')) || strategies[0] || {
      id: 'arbitrage', name: 'Market Neutral', mgmtFeeHourly: 0.0035, perfYield: 0.020, ownYield: 0.028, volatility: 0.08
    };
    const alpha = typeof biz.marketAlpha === 'number' ? biz.marketAlpha : 1.0;
    const levelScale = 1 + ((biz.level || 1) - 1) * 0.12;

    const mgmtFee = Math.round(investorAum * strategy.mgmtFeeHourly);
    const grossLpGain = investorAum * strategy.perfYield * alpha * levelScale;
    const perfFee = Math.max(0, Math.round(grossLpGain * 0.20));
    const ownReturn = Math.round(ownCapital * strategy.ownYield * alpha * levelScale);
    const totalProfit = mgmtFee + perfFee + ownReturn;

    return {
      mgmtFee,
      perfFee,
      ownReturn,
      totalProfit,
      totalAum,
      ownCapital,
      investorAum,
      strategy,
      alpha
    };
  }
});

// --- END js/modules/calculations.js ---

// --- BEGIN js/modules/tax.js ---
// Business Empire: RichMan - Tax System Module (DJP & PPh Final)
Object.assign(GameEngine.prototype, {
  getBusinessTax(biz) {
    if (!biz) return { unpaid: 0, deadline: null, suspended: false, totalPaidLifetime: 0, totalAutoPaidLifetime: 0 };
    if (!biz.tax) {
      biz.tax = { unpaid: 0, deadline: null, suspended: false, totalPaidLifetime: 0, totalAutoPaidLifetime: 0 };
    }
    return biz.tax;
  },

  renderTaxWidget() {
    const container = document.getElementById('home-tax-widget');
    if (!container) return;

    if (!this.state.taxes) {
      this.state.taxes = {
        business: { unpaid: 0, deadline: null, suspended: false, totalPaidLifetime: 0, totalAutoPaidLifetime: 0 },
        property: { unpaid: 0, deadline: null, suspended: false, totalPaidLifetime: 0, totalAutoPaidLifetime: 0 },
        stocks:   { unpaid: 0, deadline: null, suspended: false, totalPaidLifetime: 0, totalAutoPaidLifetime: 0 }
      };
    }

    const { rawStocks, rawProp } = this.getSectorRevenueBreakdown();
    const threshold = (GAME_CONFIG.TAX_CONFIG && GAME_CONFIG.TAX_CONFIG.MANDATORY_THRESHOLD) || 25000000;
    const now = Date.now();

    const bizList = this.state.businesses || [];
    let totalBizUnpaid = 0;
    let anyBizSuspended = false;
    bizList.forEach(b => {
      const t = this.getBusinessTax(b);
      totalBizUnpaid += (t.unpaid || 0);
      if (t.suspended) anyBizSuspended = true;
    });

    const taxProp = this.state.taxes.property || { unpaid: 0, deadline: null, suspended: false };
    const taxStock = this.state.taxes.stocks || { unpaid: 0, deadline: null, suspended: false };

    const totalUnpaid = totalBizUnpaid + (taxProp.unpaid || 0) + (taxStock.unpaid || 0);
    const hasSuspended = anyBizSuspended || taxProp.suspended || taxStock.suspended;

    let globalStatusBadge = '';
    if (hasSuspended) {
      globalStatusBadge = `<span class="px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-400 font-extrabold text-[11px] border border-rose-500/40 tax-warning-pulse flex items-center gap-1">🚨 SANKSI PEMBEKUAN AKTIF</span>`;
    } else if (totalUnpaid > 0) {
      globalStatusBadge = `<span class="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 font-bold text-[11px] border border-amber-500/40 flex items-center gap-1">⏳ SPT MASA PERLU DIBAYAR</span>`;
    } else {
      globalStatusBadge = `<span class="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-[11px] border border-emerald-500/40 flex items-center gap-1">✅ STATUS PAJAK TAAT</span>`;
    }

    const formatDeadline = (deadline, unpaid, isSuspended) => {
      if (isSuspended) {
        return `<span class="text-rose-400 font-black">LEWAT WAKTU (DISUSPEND)</span>`;
      }
      if (!unpaid || !deadline) {
        return `<span class="text-slate-400">Tidak ada tunggakan</span>`;
      }
      const remSec = Math.max(0, Math.ceil((deadline - now) / 1000));
      const hours = Math.floor(remSec / 3600);
      const mins = Math.floor((remSec % 3600) / 60);
      const secs = remSec % 60;
      let timeStr = '';
      if (hours > 0) {
        timeStr = `${hours}j ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}d`;
      } else {
        timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      }
      const color = remSec <= 3600 ? 'text-rose-400 font-bold tax-warning-pulse' : 'text-amber-400 font-bold';
      return `<span class="${color}" data-tax-timer="${deadline}">${timeStr}</span>`;
    };

    const renderSectorCard = (title, icon, rawIncome, taxObj, sectorKey) => {
      const isMandatory = rawIncome >= threshold;
      const isSuspended = taxObj.suspended;
      const unpaid = taxObj.unpaid || 0;

      let modeBadge = '';
      if (isSuspended) {
        modeBadge = `<span class="text-[10px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/40 font-bold">DIBEKUKAN DJP</span>`;
      } else if (isMandatory) {
        modeBadge = `<span class="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">Wajib Bayar Mandiri (5%)</span>`;
      } else {
        modeBadge = `<span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-medium">Otomatis Net 95%</span>`;
      }

      return `
        <div class="p-3 rounded-xl bg-slate-950/80 border ${isSuspended ? 'tax-suspended-glow border-rose-500/80' : (unpaid > 0 ? 'border-amber-500/40' : 'border-slate-800')} space-y-2">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-1.5 font-bold text-white text-xs">
              <span>${icon}</span>
              <span>${title}</span>
            </div>
            ${modeBadge}
          </div>

          <div class="grid grid-cols-2 gap-2 text-[11px] pt-1">
            <div>
              <span class="text-slate-400 block text-[10px]">Pendapatan Kotor:</span>
              <span class="font-bold text-slate-200">${rawIncome >= 0 ? '+' : ''}${this.formatCompact(rawIncome)}/jam</span>
            </div>
            <div>
              <span class="text-slate-400 block text-[10px]">Tagihan Pajak Terhutang:</span>
              <span class="font-bold ${unpaid > 0 ? (isSuspended ? 'text-rose-400' : 'text-amber-400') : 'text-emerald-400'}">
                ${unpaid > 0 ? this.formatMoney(unpaid) : (isMandatory ? 'Rp 0' : 'Auto 5% Terpotong')}
              </span>
            </div>
          </div>

          ${isMandatory || unpaid > 0 || isSuspended ? `
            <div class="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[10px]">
              <span class="text-slate-400">Jatuh Tempo:</span>
              ${formatDeadline(taxObj.deadline, unpaid, isSuspended)}
            </div>
            <button onclick="game.payTax('${sectorKey}')" ${unpaid <= 0 ? 'disabled' : ''} class="btn-press w-full mt-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${unpaid > 0 ? (isSuspended ? 'bg-rose-500 hover:bg-rose-400 text-slate-950 shadow-md shadow-rose-500/20' : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20') : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">
              <span>Bayar Pajak ${unpaid > 0 ? '(' + this.formatCompact(unpaid) + ')' : ''}</span>
            </button>
          ` : `
            <div class="text-[10px] text-slate-500 pt-1 border-t border-slate-800/80">
              ✓ Omzet di bawah ${this.formatCompact(threshold)}/jam, pajak 5% otomatis terpotong saat jam game berganti.
            </div>
          `}
        </div>
      `;
    };

    const bizCardsHtml = bizList.length === 0
      ? `<div class="p-3 bg-slate-950/70 rounded-xl border border-slate-800 text-center text-xs text-slate-400">Belum ada bisnis yang didirikan.</div>`
      : bizList.map(biz => {
          const sector = BUSINESS_SECTORS.find(s => s.sectorId === biz.sectorId) || { name: 'Bisnis', icon: '🏢' };
          const rawIncome = this.calculateSingleBusinessRevenue(biz);
          const taxObj = this.getBusinessTax(biz);
          const unpaid = taxObj.unpaid || 0;
          const isSuspended = taxObj.suspended;
          const isMandatory = rawIncome >= threshold;

          let modeBadge = '';
          if (isSuspended) {
            modeBadge = `<span class="text-[10px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/40 font-bold">DIBEKUKAN DJP</span>`;
          } else if (isMandatory) {
            modeBadge = `<span class="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">Wajib Mandiri (5%)</span>`;
          } else {
            modeBadge = `<span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-medium">Otomatis Net 95%</span>`;
          }

          return `
            <div class="p-3 rounded-xl bg-slate-950/80 border ${isSuspended ? 'tax-suspended-glow border-rose-500/80' : (unpaid > 0 ? 'border-amber-500/40' : 'border-slate-800')} space-y-2">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-1.5 font-bold text-white text-xs">
                  <span>${sector.icon}</span>
                  <span class="truncate max-w-[170px]">${biz.name}</span>
                  <span class="text-[10px] text-slate-400 font-normal">(${sector.name})</span>
                </div>
                ${modeBadge}
              </div>

              <div class="grid grid-cols-2 gap-2 text-[11px] pt-1">
                <div>
                  <span class="text-slate-400 block text-[10px]">Pendapatan Kotor:</span>
                  <span class="font-bold text-slate-200">${rawIncome >= 0 ? '+' : ''}${this.formatCompact(rawIncome)}/jam</span>
                </div>
                <div>
                  <span class="text-slate-400 block text-[10px]">Tagihan Pajak Terhutang:</span>
                  <span class="font-bold ${unpaid > 0 ? (isSuspended ? 'text-rose-400' : 'text-amber-400') : 'text-emerald-400'}">
                    ${unpaid > 0 ? this.formatMoney(unpaid) : (isMandatory ? 'Rp 0' : 'Auto 5% Terpotong')}
                  </span>
                </div>
              </div>

              ${isMandatory || unpaid > 0 || isSuspended ? `
                <div class="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[10px]">
                  <span class="text-slate-400">Jatuh Tempo (72 Jam):</span>
                  ${formatDeadline(taxObj.deadline, unpaid, isSuspended)}
                </div>
                <button onclick="game.payBusinessTax('${biz.instanceId}')" ${unpaid <= 0 ? 'disabled' : ''} class="btn-press w-full mt-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${unpaid > 0 ? (isSuspended ? 'bg-rose-500 hover:bg-rose-400 text-slate-950 shadow-md shadow-rose-500/20' : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20') : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">
                  <span>Bayar Pajak ${unpaid > 0 ? '(' + this.formatCompact(unpaid) + ')' : ''}</span>
                </button>
              ` : `
                <div class="text-[10px] text-slate-500 pt-1 border-t border-slate-800/80">
                  ✓ Omzet di bawah ${this.formatCompact(threshold)}/jam, pajak 5% otomatis terpotong saat jam game berganti.
                </div>
              `}
            </div>
          `;
        }).join('');

    container.innerHTML = `
      <div class="flex items-center justify-between border-b border-slate-800 pb-2.5">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-base">
            🏛️
          </div>
          <div>
            <h3 class="text-xs uppercase tracking-wider font-extrabold text-white">KPP & Kepatuhan Fiskal (DJP)</h3>
            <span class="text-[10px] text-slate-400">Tarif 5% Per Jam Game • Tenggat 72 Jam</span>
          </div>
        </div>
        ${globalStatusBadge}
      </div>

      <!-- Ringkasan Total Tagihan & Aksi Bayar Semua -->
      <div class="p-3 rounded-xl bg-gradient-to-r from-slate-900 to-slate-950 border border-slate-800 flex items-center justify-between">
        <div>
          <span class="text-[10px] text-slate-400 block uppercase font-bold tracking-wider">Total Pajak Terhutang</span>
          <div class="text-lg font-black ${totalUnpaid > 0 ? (hasSuspended ? 'text-rose-400' : 'text-amber-400') : 'text-emerald-400'}">
            ${this.formatMoney(totalUnpaid)}
          </div>
        </div>
        ${totalUnpaid > 0 ? `
          <button onclick="game.payAllTaxes()" class="btn-press px-4 py-2 rounded-xl ${hasSuspended ? 'bg-rose-500 hover:bg-rose-400 text-slate-950 shadow-rose-500/20' : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20'} font-black text-xs shadow-md flex items-center gap-1.5">
            <span>💳 Lunasi Semua Pajak</span>
          </button>
        ` : `
          <span class="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
            Bebas Tunggakan ✨
          </span>
        `}
      </div>

      <!-- Sektor Pajak Bisnis Komersial (Per Bisnis) -->
      <div class="space-y-2">
        <div class="flex items-center justify-between pt-1">
          <span class="text-xs uppercase tracking-wider font-extrabold text-slate-300 flex items-center gap-1.5">
            <span>🏢</span> Pajak Bisnis Komersial (${bizList.length} Entitas)
          </span>
          <span class="text-[11px] font-mono text-amber-400 font-bold">
            ${totalBizUnpaid > 0 ? this.formatMoney(totalBizUnpaid) : 'Rp 0'}
          </span>
        </div>
        ${bizCardsHtml}
      </div>

      <!-- Sektor Investasi & Properti -->
      <div class="space-y-2 pt-2 border-t border-slate-800/80">
        <span class="text-xs uppercase tracking-wider font-extrabold text-slate-300 flex items-center gap-1.5">
          <span>💼</span> Pajak Investasi & Properti
        </span>
        ${renderSectorCard('Sewa Properti', '🏠', rawProp, taxProp, 'property')}
        ${renderSectorCard('Dividen Portofolio Saham', '📈', rawStocks, taxStock, 'stocks')}
      </div>

      <!-- Ketentuan Peraturan Pajak -->
      <div class="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 text-[10px] text-slate-400 space-y-1">
        <div class="font-bold text-slate-300 flex items-center gap-1">
          <span>📜 Ketentuan Kebijakan Fiskal DJP:</span>
        </div>
        <div>• <strong>Tarif Pajak:</strong> Flat 5% dari pendapatan usahanya setiap jam game (berbasis 1 jam dunia nyata).</div>
        <div>• <strong>Pajak Terpisah Per Bisnis:</strong> Masing-masing perusahaan memiliki catatan pajak mandiri dan dapat dibayar terpisah.</div>
        <div>• <strong>Usaha Pemula (&lt; Rp 25 Jt/jam):</strong> Pajak 5% dipotong otomatis dari kas masuk (PPh Final net 95%).</div>
        <div>• <strong>Usaha Besar (&ge; Rp 25 Jt/jam):</strong> Wajib bayar mandiri dengan batas jatuh tempo <strong>72 jam dunia nyata (3 hari)</strong>.</div>
        <div>• <strong>Sanksi Suspensi:</strong> Jika melewati batas 72 jam belum dibayar, operasional bisnis terkait DIBEKUKAN sampai pajak dilunasi.</div>
      </div>
    `;
  },

  updateLiveTaxTimers() {
    const now = Date.now();
    document.querySelectorAll('[data-tax-timer]').forEach(el => {
      const deadline = parseInt(el.getAttribute('data-tax-timer'), 10);
      if (isNaN(deadline) || deadline <= 0) return;
      const remSec = Math.max(0, Math.ceil((deadline - now) / 1000));
      if (remSec === 0) {
        el.textContent = 'LEWAT WAKTU (DISUSPEND)';
        el.className = 'text-rose-400 font-black';
      } else {
        const hours = Math.floor(remSec / 3600);
        const mins = Math.floor((remSec % 3600) / 60);
        const secs = remSec % 60;
        if (hours > 0) {
          el.textContent = `${hours}j ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}d`;
        } else {
          el.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        }
        if (remSec <= 3600) {
          el.className = 'text-rose-400 font-bold tax-warning-pulse';
        } else {
          el.className = 'text-amber-400 font-bold';
        }
      }
    });
  },

  payBusinessTax(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;
    const taxObj = this.getBusinessTax(biz);
    const amount = taxObj.unpaid || 0;

    if (amount <= 0) {
      this.showToast(`Tidak ada tunggakan pajak untuk bisnis "${biz.name}".`, 'info');
      return;
    }

    if (this.state.cash < amount) {
      window.sound.playError();
      this.showToast(`Kas tunai tidak cukup! Butuh ${this.formatMoney(amount)} untuk melunasi pajak bisnis ini.`, 'error');
      return;
    }

    this.state.cash -= amount;
    taxObj.totalPaidLifetime = (taxObj.totalPaidLifetime || 0) + amount;
    taxObj.unpaid = 0;
    taxObj.deadline = null;
    const wasSuspended = taxObj.suspended;
    taxObj.suspended = false;

    window.sound.playCash();
    if (wasSuspended) {
      this.showToast(`✅ Pembayaran pajak bisnis "${biz.name}" sebesar ${this.formatMoney(amount)} BERHASIL! Sanksi suspensi resmi DICABUT dan operasional kembali aktif!`, 'success');
    } else {
      this.showToast(`✅ Pembayaran pajak bisnis "${biz.name}" sebesar ${this.formatMoney(amount)} BERHASIL disetorkan ke Kas Negara!`, 'success');
    }

    this.saveGame();
    this.render();
  },

  payTax(sector) {
    if (sector === 'business') {
      let totalBizDue = 0;
      if (Array.isArray(this.state.businesses)) {
        this.state.businesses.forEach(b => {
          totalBizDue += (this.getBusinessTax(b).unpaid || 0);
        });
      }
      if (totalBizDue <= 0) {
        this.showToast('Tidak ada tagihan pajak bisnis yang perlu dibayar.', 'info');
        return;
      }
      if (this.state.cash < totalBizDue) {
        window.sound.playError();
        this.showToast(`Kas tunai tidak cukup! Butuh ${this.formatMoney(totalBizDue)} untuk melunasi seluruh pajak bisnis.`, 'error');
        return;
      }
      this.state.cash -= totalBizDue;
      let hadSuspended = false;
      this.state.businesses.forEach(b => {
        const t = this.getBusinessTax(b);
        if (t.unpaid > 0) {
          if (t.suspended) hadSuspended = true;
          t.totalPaidLifetime = (t.totalPaidLifetime || 0) + t.unpaid;
          t.unpaid = 0;
          t.deadline = null;
          t.suspended = false;
        }
      });
      window.sound.playCash();
      if (hadSuspended) {
        this.showToast(`✅ Pembayaran seluruh pajak bisnis (${this.formatMoney(totalBizDue)}) BERHASIL! Seluruh sanksi suspensi bisnis dicabut!`, 'success');
      } else {
        this.showToast(`✅ Pembayaran seluruh pajak bisnis (${this.formatMoney(totalBizDue)}) BERHASIL disetorkan!`, 'success');
      }
      this.saveGame();
      this.render();
      return;
    }

    if (!this.state.taxes || !this.state.taxes[sector]) return;
    const taxObj = this.state.taxes[sector];
    const amount = taxObj.unpaid || 0;

    if (amount <= 0) {
      this.showToast('Tidak ada tagihan pajak untuk sektor ini.', 'info');
      return;
    }

    if (this.state.cash < amount) {
      window.sound.playError();
      this.showToast(`Kas tunai tidak cukup! Butuh ${this.formatMoney(amount)} untuk melunasi pajak.`, 'error');
      return;
    }

    this.state.cash -= amount;
    taxObj.totalPaidLifetime = (taxObj.totalPaidLifetime || 0) + amount;
    taxObj.unpaid = 0;
    taxObj.deadline = null;
    const wasSuspended = taxObj.suspended;
    taxObj.suspended = false;

    window.sound.playCash();
    const secName = sector === 'property' ? 'Sewa Properti' : 'Dividen Saham';
    if (wasSuspended) {
      this.showToast(`✅ Pembayaran pajak ${secName} sebesar ${this.formatMoney(amount)} BERHASIL! Sanksi suspensi resmi DICABUT dan pendapatan kembali aktif!`, 'success');
    } else {
      this.showToast(`✅ Pembayaran pajak ${secName} sebesar ${this.formatMoney(amount)} BERHASIL! SPT Masa telah disetorkan ke Kas Negara.`, 'success');
    }

    this.saveGame();
    this.render();
  },

  payAllTaxes() {
    let totalDue = 0;
    if (Array.isArray(this.state.businesses)) {
      this.state.businesses.forEach(b => {
        totalDue += (this.getBusinessTax(b).unpaid || 0);
      });
    }
    ['property', 'stocks'].forEach(s => {
      if (this.state.taxes && this.state.taxes[s]) {
        totalDue += (this.state.taxes[s].unpaid || 0);
      }
    });

    if (totalDue <= 0) {
      this.showToast('Seluruh kewajiban pajak Anda telah lunas!', 'info');
      return;
    }

    if (this.state.cash < totalDue) {
      window.sound.playError();
      this.showToast(`Kas tunai tidak cukup! Butuh total ${this.formatMoney(totalDue)} untuk melunasi seluruh pajak.`, 'error');
      return;
    }

    this.state.cash -= totalDue;
    let hadSuspended = false;

    if (Array.isArray(this.state.businesses)) {
      this.state.businesses.forEach(b => {
        const t = this.getBusinessTax(b);
        if (t.unpaid > 0) {
          if (t.suspended) hadSuspended = true;
          t.totalPaidLifetime = (t.totalPaidLifetime || 0) + t.unpaid;
          t.unpaid = 0;
          t.deadline = null;
          t.suspended = false;
        }
      });
    }

    ['property', 'stocks'].forEach(s => {
      const taxObj = this.state.taxes[s];
      if (taxObj && taxObj.unpaid > 0) {
        if (taxObj.suspended) hadSuspended = true;
        taxObj.totalPaidLifetime = (taxObj.totalPaidLifetime || 0) + taxObj.unpaid;
        taxObj.unpaid = 0;
        taxObj.deadline = null;
        taxObj.suspended = false;
      }
    });

    window.sound.playCash();
    if (hadSuspended) {
      this.showToast(`✅ Seluruh pajak senilai ${this.formatMoney(totalDue)} LUNAS! Seluruh pembekuan/suspensi telah dicabut!`, 'success');
    } else {
      this.showToast(`✅ Seluruh pajak senilai ${this.formatMoney(totalDue)} LUNAS! Kerajaan bisnis Anda 100% taat aturan pajak!`, 'success');
    }

    this.saveGame();
    this.render();
  }
});

// --- END js/modules/tax.js ---

// --- BEGIN js/modules/business.js ---
// Business Empire: RichMan - Business Management System Module
Object.assign(GameEngine.prototype, {
  showOwnedBusinesses() {
    this.businessView = 'owned';
    const owned = document.getElementById('biz-view-owned');
    const cat = document.getElementById('biz-view-catalog');
    const det = document.getElementById('biz-view-detail');
    if (owned) {
      owned.classList.remove('hidden');
      owned.classList.remove('view-transition');
      void owned.offsetWidth;
      owned.classList.add('view-transition');
    }
    if (cat) cat.classList.add('hidden');
    if (det) det.classList.add('hidden');
    this.renderOwnedBusinesses();
  },

  showBusinessCatalog() {
    this.businessView = 'catalog';
    const owned = document.getElementById('biz-view-owned');
    const cat = document.getElementById('biz-view-catalog');
    const det = document.getElementById('biz-view-detail');
    if (owned) owned.classList.add('hidden');
    if (cat) {
      cat.classList.remove('hidden');
      cat.classList.remove('view-transition');
      void cat.offsetWidth;
      cat.classList.add('view-transition');
    }
    if (det) det.classList.add('hidden');
    this.renderBusinessCatalog();
  },

  showBusinessDetail(instanceId) {
    this.businessView = 'detail';
    if (this.selectedBizId !== instanceId) {
      this.detailSubTab = 'active';
    }
    this.selectedBizId = instanceId;
    const owned = document.getElementById('biz-view-owned');
    const cat = document.getElementById('biz-view-catalog');
    const det = document.getElementById('biz-view-detail');
    if (owned) owned.classList.add('hidden');
    if (cat) cat.classList.add('hidden');
    if (det) {
      det.classList.remove('hidden');
      det.classList.remove('view-transition');
      void det.offsetWidth;
      det.classList.add('view-transition');
    }
    this.renderBusinessDetail(instanceId);
  },

  setDetailSubTab(subTab) {
    this.detailSubTab = subTab;
    window.sound.playClick();
    if (this.selectedBizId) {
      this.renderBusinessDetail(this.selectedBizId);
    }
  },

  openFoundBusinessModal(sectorId, subTypeId = null) {
    const sector = BUSINESS_SECTORS.find(s => s.sectorId === sectorId);
    if (!sector) return;

    this.pendingFoundSectorId = sectorId;
    this.pendingFoundSubtypeId = subTypeId || (sector.hasSubtypes ? sector.subtypes[0].id : null);

    const modal = document.getElementById('found-biz-modal');
    document.getElementById('found-biz-modal-title').innerText = `Dirikan ${sector.name}`;

    const subtypeCont = document.getElementById('found-biz-subtype-container');
    const subtypeList = document.getElementById('found-biz-subtypes-list');

    if (sector.hasSubtypes) {
      subtypeCont.classList.remove('hidden');
      subtypeList.innerHTML = sector.subtypes.map(sub => `
        <label class="flex items-center justify-between p-2.5 rounded-xl border ${this.pendingFoundSubtypeId === sub.id ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-800 bg-slate-950'} cursor-pointer transition">
          <div class="flex items-center gap-2">
            <input type="radio" name="biz_subtype_radio" value="${sub.id}" ${this.pendingFoundSubtypeId === sub.id ? 'checked' : ''} onchange="game.selectSubtype('${sub.id}')" class="text-emerald-500">
            <div>
              <div class="font-bold text-white text-xs">${sub.name}</div>
              <div class="text-[11px] text-slate-400">${sub.desc}</div>
            </div>
          </div>
          <div class="text-right">
            <div class="font-bold text-white text-xs">${this.formatCompact(sub.cost)}</div>
            <div class="text-[11px] text-emerald-400">+${this.formatCompact(sub.revenue)}/jam</div>
          </div>
        </label>
      `).join('');
    } else {
      subtypeCont.classList.add('hidden');
    }

    // Default Name Suggestion
    const defaultName = `${sector.name} ${this.state.businesses.length + 1}`;
    document.getElementById('found-biz-name-input').value = defaultName;

    this.updateFoundModalCostAndRev();
    modal.classList.remove('hidden');
    window.sound.playClick();
  },

  selectSubtype(subId) {
    this.pendingFoundSubtypeId = subId;
    this.updateFoundModalCostAndRev();
    const sector = BUSINESS_SECTORS.find(s => s.sectorId === this.pendingFoundSectorId);
    if (sector && sector.hasSubtypes) {
      const sub = sector.subtypes.find(x => x.id === subId);
      if (sub) {
        document.getElementById('found-biz-name-input').value = `${sub.name}`;
      }
      const list = document.getElementById('found-biz-subtypes-list');
      if (list) {
        list.querySelectorAll('label').forEach(lbl => {
          const radio = lbl.querySelector('input[type="radio"]');
          const isChecked = radio && radio.value === subId;
          lbl.className = `flex items-center justify-between p-2.5 rounded-xl border ${isChecked ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-800 bg-slate-950'} cursor-pointer transition`;
        });
      }
    }
  },

  updateFoundModalCostAndRev() {
    const sector = BUSINESS_SECTORS.find(s => s.sectorId === this.pendingFoundSectorId);
    if (!sector) return;

    let cost = 0;
    let rev = 0;

    if (sector.hasSubtypes && this.pendingFoundSubtypeId) {
      const sub = sector.subtypes.find(x => x.id === this.pendingFoundSubtypeId);
      if (sub) {
        cost = sub.cost;
        rev = sub.revenue;
      }
    } else {
      cost = sector.baseCost || 0;
      rev = sector.baseRevenue || 0;
    }

    document.getElementById('found-biz-cost-display').innerText = this.formatMoney(cost);
    document.getElementById('found-biz-rev-display').innerText = sector.isFleet
      ? 'Tergantung Pembelian Armada'
      : (sector.isBank ? 'Bunga Dinamis' : (sector.isTech ? 'Honor Proyek & Beban Gaji' : (sector.isHedgeFund ? 'Fee & Alpha AUM Dinamis' : (sector.isAirline ? 'Tergantung Rute & Armada' : (sector.isOil ? 'Kontrak Pasokan Migas' : (sector.isMining ? 'Kontrak Suplai Mineral' : `+${this.formatMoney(rev)}/jam`))))));
  },

  closeFoundBizModal() {
    const modal = document.getElementById('found-biz-modal');
    if (modal) modal.classList.add('hidden');
  },

  confirmFoundBusiness() {
    const sector = BUSINESS_SECTORS.find(s => s.sectorId === this.pendingFoundSectorId);
    if (!sector) return;

    let cost = 0;
    let sub = null;
    if (sector.hasSubtypes && this.pendingFoundSubtypeId) {
      sub = sector.subtypes.find(x => x.id === this.pendingFoundSubtypeId);
      cost = sub ? sub.cost : 0;
    } else {
      cost = sector.baseCost || 0;
    }

    if (this.state.cash < cost) {
      window.sound.playError();
      this.showToast('Uang tunai Anda tidak mencukupi untuk mendirikan bisnis ini!', 'error');
      return;
    }

    const nameInput = document.getElementById('found-biz-name-input').value.trim();
    const bizName = nameInput || (sub ? sub.name : sector.name);

    this.state.cash -= cost;

    const newBiz = {
      instanceId: 'biz_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      sectorId: sector.sectorId,
      subTypeId: this.pendingFoundSubtypeId,
      name: bizName,
      groupId: null,
      stars: (sub && sub.stars) ? sub.stars : (sector.isHotel ? 2 : undefined),
      level: 1,
      foundedAt: this.state.gameHours,
      parkingCapacity: sector.isFleet ? 10 : (sector.isLogistics ? 8 : 0),
      vehicles: sector.isFleet ? [
        { id: 'v_' + Date.now(), modelId: 'veh_vios', km: 0 }
      ] : [],
      trucks: sector.isLogistics ? [
        { id: 't_' + Date.now(), modelId: 'trk_pickup', km: 0 }
      ] : [],
      warehouseLevel: sector.isLogistics ? 1 : 0,
      warehouseCapacity: sector.isLogistics ? 1 : 0,
      tenants: sector.isLogistics ? ['tenant_umkm'] : [],
      vault: sector.isBank ? (sector.vaultReserves || 2000000000) : 0,
      customerDeposits: sector.isBank ? (sector.initialCustomerDeposits || 1500000000) : 0,
      depositRate: sector.isBank ? (sector.depositRate || 5.0) : 0,
      creditRate: sector.isBank ? (sector.creditRate || 11.5) : 0,
      securities: sector.isBank ? { active: false, level: 0, foundingInProgress: null, upgradeInProgress: null } : undefined,
      ownCapital: sector.isHedgeFund ? (sector.initialOwnCapital || 15000000000) : 0,
      investorAum: sector.isHedgeFund ? (sector.initialInvestorAum || 25000000000) : 0,
      strategyId: sector.isHedgeFund ? 'arbitrage' : undefined,
      marketAlpha: sector.isHedgeFund ? 1.0 : undefined,
      acceptingInvestors: sector.isHedgeFund ? true : undefined,
      workstations: sector.isTech ? 15 : 0,
      employees: sector.isTech ? { dev: 4, lead: 1, designer: 4, tester: 2 } : null,
      activeProject: null,
      completedProjectsCount: 0,
      planes: sector.isAirline ? [
        {
          id: 'plane_' + Date.now(),
          modelId: 'jet_embraer_195',
          isGrounded: false,
          airworthyHoursLeft: 16,
          maintenanceInProgress: null,
          purchasedAt: Date.now()
        }
      ] : [],
      unlockedContinents: sector.isAirline ? [] : undefined,
      rentedAirports: sector.isAirline ? {} : undefined,
      airportSignings: sector.isAirline ? {} : undefined,
      internationalLicense: sector.isAirline ? false : undefined,
      internationalRoutes: sector.isAirline ? {} : undefined,
      selectedContinentId: sector.isAirline ? 'asia' : undefined,
      autoMaintenance: sector.isAirline ? true : false,
      facilities: sector.isOil ? [
        { id: 'oil_pumpjack', count: 1 }
      ] : (sector.isMining ? [
        { id: 'mining_excavator_fleet', count: 1 }
      ] : []),
      contracts: (sector.isOil || sector.isMining) ? [] : undefined,
      contractSigningInProgress: null,
      allTimeEarnings: 0,
      tax: { unpaid: 0, deadline: null, suspended: false, totalPaidLifetime: 0, totalAutoPaidLifetime: 0 }
    };

    this.state.businesses.push(newBiz);
    this.closeFoundBizModal();
    window.sound.playUpgrade();
    this.showToast(`Selamat! "${bizName}" resmi didirikan dan beroperasi!`, 'success');
    this.saveGame();
    this.showOwnedBusinesses();
    this.render();
  },

  sellBusiness(bizId) {
    const biz = this.state.businesses.find(b => b.instanceId === bizId);
    if (!biz) return;

    const valuation = this.calculateBusinessValuation(biz);
    // Persyaratan: Uang hasil penjualan diterima pemain 30% dari kapitalisasi/valuasi bisnis
    const payout = Math.round(valuation * 0.3);

    // Cek tunggakan pajak mandiri bisnis jika ada
    const bizTax = this.getBusinessTax(biz);
    const unpaidTax = (bizTax && bizTax.unpaid) ? bizTax.unpaid : 0;

    let confirmMsg = `Konfirmasi Penjualan / Likuidasi Bisnis:\n\n` +
      `🏢 Nama Bisnis: "${biz.name}"\n` +
      `🏛️ Kapitalisasi / Valuasi Pasar: ${this.formatMoney(valuation)}\n` +
      `💰 Hasil Penjualan Bersih (30%): ${this.formatMoney(payout)}\n`;

    if (unpaidTax > 0) {
      confirmMsg += `⚠️ Tunggakan Pajak Mandiri: -${this.formatMoney(unpaidTax)} (akan dipotong otomatis)\n`;
      if (payout < unpaidTax) {
        confirmMsg += `\n❌ Hasil penjualan tidak cukup melunasi tunggakan pajak (${this.formatMoney(unpaidTax)})! Lunasi pajak terlebih dahulu.`;
      }
    }

    confirmMsg += `\nApakah Anda yakin ingin melikuidasi & menjual bisnis ini? Seluruh aset, armada, dan fasilitasnya akan dilikuidasi permanen.`;

    if (!confirm(confirmMsg)) return;

    let netReceived = payout;
    if (unpaidTax > 0) {
      if (netReceived < unpaidTax) {
        window.sound.playError();
        this.showToast(`Gagal menjual: Hasil penjualan tidak cukup melunasi tunggakan pajak ${this.formatMoney(unpaidTax)}!`, 'error');
        return;
      }
      netReceived -= unpaidTax;
      this.showToast(`Tunggakan pajak ${this.formatMoney(unpaidTax)} otomatis dilunasi dari hasil likuidasi.`, 'info');
    }

    this.state.cash += netReceived;
    this.state.totalEarnedLifetime += netReceived;

    // Hapus bisnis dari daftar kepemilikan
    this.state.businesses = this.state.businesses.filter(b => b.instanceId !== bizId);

    if (this.selectedBizId === bizId) {
      this.selectedBizId = null;
      this.businessView = 'owned';
    }

    this.saveGame();
    window.sound.playCash();
    this.showToast(`Bisnis "${biz.name}" berhasil dijual! Anda menerima ${this.formatMoney(netReceived)} (30% dari kapitalisasi bisnis).`, 'success');
    this.showOwnedBusinesses();
    this.render();
  },

  getBusinessUpgradeCost(biz) {
    const sector = BUSINESS_SECTORS.find(s => s.sectorId === biz.sectorId);
    let baseCost = sector ? (sector.baseCost || 50000000) : 50000000;
    if (sector && sector.hasSubtypes && biz.subTypeId) {
      const sub = sector.subtypes.find(st => st.id === biz.subTypeId);
      if (sub) baseCost = sub.cost;
    }
    return Math.round(baseCost * Math.pow(1.5, biz.level));
  },

  getUpgradeDurationSeconds(biz) {
    if (biz.sectorId === 'fashion') {
      const stage = FASHION_STAGES.find(s => s.level === biz.level + 1);
      if (stage && stage.upgradeDuration) return stage.upgradeDuration;
    }
    if (biz.sectorId === 'hotel') {
      const stage = HOTEL_STAGES.find(s => s.level === biz.level + 1);
      if (stage && stage.upgradeDuration) return stage.upgradeDuration;
    }
    if (biz.level === 1) return 20; // 20 detik
    if (biz.level === 2) return 45; // 45 detik
    if (biz.level === 3) return 90; // 1.5 menit
    if (biz.level === 4) return 180; // 3 menit
    if (biz.level === 5) return 300; // 5 menit
    return 600; // 10 menit
  },

  getBankCustomerDeposits(biz) {
    if (typeof biz.customerDeposits === 'number') {
      return Math.round(biz.customerDeposits);
    }
    return 1500000000;
  },

  getBankDepositGrowthRate(biz) {
    const lvl = biz.level || 1;
    const depRate = biz.depositRate || 5.0; // Benchmark suku bunga simpanan perbankan ~3.5%
    const rateMultiplier = Math.max(0.3, Math.min(3.0, depRate / 3.5));
    const baseGrowthByLevel = {
      1: 600000000,       // ~Rp 600 Juta / jam dasar
      2: 2000000000,      // ~Rp 2 Miliar / jam dasar
      3: 6500000000,      // ~Rp 6,5 Miliar / jam dasar
      4: 20000000000,     // ~Rp 20 Miliar / jam dasar
      5: 60000000000,     // ~Rp 60 Miliar / jam dasar
      6: 180000000000     // ~Rp 180 Miliar / jam dasar
    };
    const baseGrowth = baseGrowthByLevel[lvl] || Math.round(180000000000 * Math.pow(2.4, lvl - 6));
    const secSynergy = (biz.securities && biz.securities.active)
      ? (1 + ((typeof BANK_SECURITIES_CONFIG !== 'undefined' && BANK_SECURITIES_CONFIG.DPK_GROWTH_SYNERGY_BONUS) || 0.25))
      : 1;
    return Math.round(baseGrowth * rateMultiplier * secSynergy);
  },

  getBankRequiredCustomerDeposits(level) {
    const requirements = {
      1: 5000000000,    // Level 1 -> 2: Butuh Rp 5 Miliar DPK Nasabah
      2: 20000000000,   // Level 2 -> 3: Butuh Rp 20 Miliar DPK Nasabah
      3: 75000000000,   // Level 3 -> 4: Butuh Rp 75 Miliar DPK Nasabah
      4: 250000000000,  // Level 4 -> 5: Butuh Rp 250 Miliar DPK Nasabah
      5: 750000000000,  // Level 5 -> 6: Butuh Rp 750 Miliar DPK Nasabah
      6: 2000000000000  // Level 6 -> 7: Butuh Rp 2 Triliun DPK Nasabah
    };
    return requirements[level] || Math.round(2000000000000 * Math.pow(2.5, level - 6));
  },

  getBankSecuritiesStatus(biz) {
    const cfg = typeof BANK_SECURITIES_CONFIG !== 'undefined' ? BANK_SECURITIES_CONFIG : {
      REQUIRED_DPK: 100000000000,
      REQUIRED_STOCK_VALUE: 25000000000,
      FOUNDING_COST: 10000000000,
      LICENSING_DURATION_SEC: 45,
      STAGES: []
    };
    if (!biz.securities) {
      biz.securities = { active: false, level: 0, foundingInProgress: null, upgradeInProgress: null };
    }
    const custDep = this.getBankCustomerDeposits(biz);
    const stockVal = this.getTotalStockPortfolioValue();
    const dpkMet = custDep >= cfg.REQUIRED_DPK;
    const stockMet = stockVal >= cfg.REQUIRED_STOCK_VALUE;
    const isActive = !!biz.securities.active;
    const secLevel = isActive ? (biz.securities.level || 1) : 0;
    const stage = isActive ? (cfg.STAGES.find(s => s.level === secLevel) || cfg.STAGES[0]) : null;
    const nextStage = isActive ? (cfg.STAGES.find(s => s.level === secLevel + 1) || null) : cfg.STAGES[0];
    return {
      cfg,
      isActive,
      isLicensing: !!biz.securities.foundingInProgress,
      isUpgrading: !!biz.securities.upgradeInProgress,
      secLevel,
      stage,
      nextStage,
      custDep,
      stockVal,
      reqDpk: cfg.REQUIRED_DPK,
      reqStock: cfg.REQUIRED_STOCK_VALUE,
      foundingCost: cfg.FOUNDING_COST,
      dpkMet,
      stockMet,
      canOpen: !isActive && !biz.securities.foundingInProgress && dpkMet && stockMet
    };
  },

  getHedgeFundAumGrowthRate(biz) {
    const lvl = biz.level || 1;
    const levels = typeof HEDGE_FUND_LEVELS !== 'undefined' ? HEDGE_FUND_LEVELS : [];
    const tier = levels.find(t => t.level === lvl);
    const baseGrowth = tier ? tier.baseAumGrowth : Math.round(550000000000 * Math.pow(2.3, lvl - 6));
    const strategies = typeof HEDGE_FUND_STRATEGIES !== 'undefined' ? HEDGE_FUND_STRATEGIES : [];
    const strat = strategies.find(s => s.id === (biz.strategyId || 'arbitrage')) || { aumGrowthMult: 1.0 };
    return Math.round(baseGrowth * (strat.aumGrowthMult || 1.0));
  },

  getHedgeFundRequiredAum(level) {
    const levels = typeof HEDGE_FUND_LEVELS !== 'undefined' ? HEDGE_FUND_LEVELS : [];
    const tier = levels.find(t => t.level === level);
    if (tier) return tier.requiredNextAum;
    return Math.round(10000000000000 * Math.pow(2.5, level - 6));
  },

  getGarageUpgradeDuration(biz) {
    const isTaxi = biz.sectorId === 'taxi';
    const curCap = biz.parkingCapacity || (isTaxi ? 10 : 8);
    if (isTaxi) {
      return Math.min(300, 25 + Math.floor((curCap - 10) / 5) * 15);
    } else {
      return Math.min(300, 30 + Math.floor((curCap - 8) / 4) * 20);
    }
  },

  upgradeBusinessLevel(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;

    if (biz.sectorId === 'taxi' || biz.sectorId === 'logistics' || biz.sectorId === 'tech' || biz.sectorId === 'airline' || biz.sectorId === 'oil' || biz.sectorId === 'mining') {
      let msg = 'Pemasukan armada dihitung dari unit kendaraan di Showroom, bukan dari upgrade level bisnis!';
      if (biz.sectorId === 'tech') {
        msg = 'Software house meraih cuan dari honor proyek! Rekrut karyawan & upgrade kantor untuk mengambil proyek besar.';
      } else if (biz.sectorId === 'airline') {
        msg = 'Maskapai berkembang dengan membuka rute penerbangan baru ke berbagai negara & membeli pesawat!';
      } else if (biz.sectorId === 'oil') {
        msg = 'Perusahaan minyak berkembang melalui pemenuhan kontrak pasokan migas dan perluasan fasilitas produksi!';
      } else if (biz.sectorId === 'mining') {
        msg = 'Perusahaan tambang berkembang melalui pemenuhan kontrak pasokan mineral dan pengadaan fasilitas tambang!';
      }
      this.showToast(msg, 'info');
      return;
    }

    if (biz.upgradeInProgress) {
      const remSec = Math.max(0, Math.ceil((biz.upgradeEndTime - Date.now()) / 1000));
      this.showToast(`Proyek ekspansi masih berlangsung! Tersisa ${this.formatDuration(remSec)}.`, 'warning');
      return;
    }

    if (biz.sectorId === 'fashion' && biz.level >= FASHION_STAGES.length) {
      this.showToast('Brand Fashion telah mencapai puncak ekspansi internasional tertinggi (Level 6)!', 'info');
      return;
    }

    if (biz.sectorId === 'hotel' && biz.level >= HOTEL_STAGES.length) {
      this.showToast('Hotel telah mencapai kelas kemewahan tertinggi (Level 6 Super VIP Resort)!', 'info');
      return;
    }

    // Khusus Bisnis Bank: Syarat Dana Simpanan Nasabah
    if (biz.sectorId === 'bank') {
      const currentDeposits = this.getBankCustomerDeposits(biz);
      const requiredDeposits = this.getBankRequiredCustomerDeposits(biz.level);
      if (currentDeposits < requiredDeposits) {
        window.sound.playError();
        const growthRate = this.getBankDepositGrowthRate(biz);
        this.showToast(`⚠️ Syarat ekspansi bank belum terpenuhi! Bank Anda membutuhkan dana simpanan nasabah minimal ${this.formatMoney(requiredDeposits)} (Saat ini: ${this.formatMoney(currentDeposits)}). Simpanan nasabah bertambah otomatis +${this.formatCompact(growthRate)}/jam. Naikkan suku bunga simpanan agar lebih cepat!`, 'error');
        return;
      }
    }

    // Khusus Bisnis Hedge Fund: Syarat Total AUM Kelolaan
    if (biz.sectorId === 'hedge_fund') {
      const totalAum = (biz.ownCapital || 0) + (biz.investorAum || 0);
      const reqAum = this.getHedgeFundRequiredAum(biz.level);
      if (totalAum < reqAum) {
        window.sound.playError();
        const aumGrowth = this.getHedgeFundAumGrowthRate(biz);
        this.showToast(`⚠️ Syarat ekspansi Hedge Fund belum terpenuhi! Total AUM harus mencapai ${this.formatMoney(reqAum)} (Saat ini: ${this.formatMoney(totalAum)}). Dana investor bertambah +${this.formatCompact(aumGrowth)}/jam atau setor modal sendiri!`, 'error');
        return;
      }
    }

    const cost = this.getBusinessUpgradeCost(biz);
    if (this.state.cash < cost) {
      window.sound.playError();
      this.showToast(`Uang tunai tidak mencukupi untuk biaya proyek ekspansi! Butuh ${this.formatCompact(cost)}`, 'error');
      return;
    }

    const durationSec = this.getUpgradeDurationSeconds(biz);
    this.state.cash -= cost;
    biz.upgradeInProgress = true;
    biz.upgradeStartTime = Date.now();
    biz.upgradeEndTime = Date.now() + durationSec * 1000;
    biz.upgradeTargetLevel = biz.level + 1;

    window.sound.playUpgrade();
    this.showToast(`Proyek renovasi & ekspansi "${biz.name}" resmi dimulai! Estimasi pengerjaan: ${this.formatDuration(durationSec)}`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  upgradeParkingCapacity(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;

    if (biz.garageUpgradeInProgress) {
      const remSec = Math.max(0, Math.ceil((biz.garageUpgradeEndTime - Date.now()) / 1000));
      this.showToast(`Proyek perluasan garasi sedang berlangsung! Tersisa ${this.formatDuration(remSec)}.`, 'warning');
      return;
    }

    const isTaxi = biz.sectorId === 'taxi';
    const cost = isTaxi ? 35000000 : 95000000;
    const addedSlots = isTaxi ? 5 : 4;

    if (this.state.cash < cost) {
      window.sound.playError();
      this.showToast(`Uang tunai tidak mencukupi untuk memperluas garasi! Butuh ${this.formatCompact(cost)}`, 'error');
      return;
    }

    const durationSec = this.getGarageUpgradeDuration(biz);
    this.state.cash -= cost;
    biz.garageUpgradeInProgress = true;
    biz.garageUpgradeStartTime = Date.now();
    biz.garageUpgradeEndTime = Date.now() + durationSec * 1000;
    biz.garageUpgradeAddedSlots = addedSlots;
    biz.garageUpgradeTargetCapacity = (biz.parkingCapacity || (isTaxi ? 10 : 8)) + addedSlots;

    window.sound.playUpgrade();
    this.showToast(`Proyek konstruksi garasi "${biz.name}" (+${addedSlots} slot) resmi dimulai! Estimasi: ${this.formatDuration(durationSec)}.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  buyTaxiVehicle(instanceId, modelId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;

    const currentCount = (biz.vehicles || []).length;
    if (currentCount >= (biz.parkingCapacity || 10)) {
      window.sound.playError();
      this.showToast('Parkiran penuh! Upgrade kapasitas lahan parkir terlebih dahulu.', 'error');
      return;
    }

    const model = TAXI_FLEET_VEHICLES.find(x => x.id === modelId);
    if (!model) return;

    if (this.state.cash < model.cost) {
      window.sound.playError();
      this.showToast('Uang tunai tidak mencukupi untuk membeli armada ini!', 'error');
      return;
    }

    this.state.cash -= model.cost;
    if (!biz.vehicles) biz.vehicles = [];
    biz.vehicles.push({
      id: 'v_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      modelId: model.id,
      km: 0
    });

    window.sound.playCash();
    this.showToast(`Berhasil membeli 1 unit ${model.name}!`, 'success');
    this.saveGame();
    this.render();
    this.renderBusinessDetail(instanceId);
  },

  serviceTaxiVehicle(instanceId, vId) {
    this.showToast('Masa pakai armada kini habis pakai (pensiun otomatis). Silakan beli armada baru di showroom!', 'info');
  },

  sellTaxiVehicle(instanceId, vId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || !biz.vehicles) return;

    const idx = biz.vehicles.findIndex(x => x.id === vId);
    if (idx === -1) return;

    const v = biz.vehicles[idx];
    const model = TAXI_FLEET_VEHICLES.find(x => x.id === v.modelId);
    if (!model) {
      biz.vehicles.splice(idx, 1);
      this.saveGame();
      this.render();
      this.renderBusinessDetail(instanceId);
      return;
    }
    const scrapVal = Math.round(model.cost * 0.35 * Math.max(0.3, 1 - (v.km / model.maxKm)));

    biz.vehicles.splice(idx, 1);
    this.state.cash += scrapVal;
    biz.allTimeEarnings = (biz.allTimeEarnings || 0) + scrapVal;
    window.sound.playCash();
    this.showToast(`Armada ${model.name} dijual seharga ${this.formatCompact(scrapVal)}. 1 slot parkir kosong!`, 'info');
    this.saveGame();
    this.render();
    this.renderBusinessDetail(instanceId);
  },

  buyLogisticsTruck(instanceId, modelId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;

    const currentCount = (biz.trucks || []).length;
    if (currentCount >= (biz.parkingCapacity || 8)) {
      window.sound.playError();
      this.showToast('Lahan parkir truk penuh! Upgrade kapasitas garasi terlebih dahulu.', 'error');
      return;
    }

    const model = LOGISTICS_FLEET_VEHICLES.find(x => x.id === modelId);
    if (!model) return;

    if (this.state.cash < model.cost) {
      window.sound.playError();
      this.showToast('Uang tunai tidak mencukupi untuk membeli truk ini!', 'error');
      return;
    }

    this.state.cash -= model.cost;
    if (!biz.trucks) biz.trucks = [];
    biz.trucks.push({
      id: 't_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      modelId: model.id,
      km: 0
    });

    window.sound.playCash();
    this.showToast(`Berhasil membeli 1 unit ${model.name}!`, 'success');
    this.saveGame();
    this.render();
    this.renderBusinessDetail(instanceId);
  },

  serviceLogisticsTruck(instanceId, tId) {
    this.showToast('Masa pakai truk kini habis pakai (pensiun otomatis). Silakan beli unit baru di showroom!', 'info');
  },

  sellLogisticsTruck(instanceId, tId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || !biz.trucks) return;

    const idx = biz.trucks.findIndex(x => x.id === tId);
    if (idx === -1) return;

    const t = biz.trucks[idx];
    const model = LOGISTICS_FLEET_VEHICLES.find(x => x.id === t.modelId);
    if (!model) {
      biz.trucks.splice(idx, 1);
      this.saveGame();
      this.render();
      this.renderBusinessDetail(instanceId);
      return;
    }
    const scrapVal = Math.round(model.cost * 0.35 * Math.max(0.3, 1 - (t.km / model.maxKm)));

    biz.trucks.splice(idx, 1);
    this.state.cash += scrapVal;
    biz.allTimeEarnings = (biz.allTimeEarnings || 0) + scrapVal;
    window.sound.playCash();
    this.showToast(`Truk ${model.name} dijual seharga ${this.formatCompact(scrapVal)}!`, 'info');
    this.saveGame();
    this.render();
    this.renderBusinessDetail(instanceId);
  },

  upgradeWarehouse(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;

    if (biz.warehouseUpgradeInProgress) {
      const remSec = Math.max(0, Math.ceil((biz.warehouseUpgradeEndTime - Date.now()) / 1000));
      this.showToast(`Proyek ekspansi gudang sedang berlangsung! Tersisa ${this.formatDuration(remSec)}.`, 'warning');
      return;
    }

    const curLvl = biz.warehouseLevel || 1;
    if (curLvl >= WAREHOUSE_TIERS.length || curLvl >= 10) {
      this.showToast('Fasilitas & slot gudang telah mencapai tingkat maksimal (Level 10 - 10 Slot Mitra)!', 'info');
      return;
    }

    const nextTier = WAREHOUSE_TIERS.find(t => t.level === curLvl + 1);
    if (!nextTier) return;

    if (this.state.cash < nextTier.upgradeCost) {
      window.sound.playError();
      this.showToast(`Uang tidak cukup untuk ekspansi gudang! Butuh ${this.formatCompact(nextTier.upgradeCost)}`, 'error');
      return;
    }

    const durationSec = nextTier.upgradeDuration || 30;
    this.state.cash -= nextTier.upgradeCost;
    biz.warehouseUpgradeInProgress = true;
    biz.warehouseUpgradeStartTime = Date.now();
    biz.warehouseUpgradeEndTime = Date.now() + durationSec * 1000;
    biz.warehouseUpgradeTargetLevel = curLvl + 1;

    window.sound.playUpgrade();
    this.showToast(`Proyek ekspansi gudang ke Level ${biz.warehouseUpgradeTargetLevel} (+1 Slot: "${nextTier.name}") resmi dimulai! Estimasi pengerjaan: ${this.formatDuration(durationSec)}.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  upgradeWarehouseTier(instanceId) {
    this.upgradeWarehouse(instanceId);
  },

  upgradeWarehouseCapacity(instanceId) {
    this.upgradeWarehouse(instanceId);
  },

  signTenantContract(instanceId, tenantId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;

    const tenant = LOGISTICS_TENANTS_CATALOG.find(x => x.id === tenantId);
    if (!tenant) return;

    if (!biz.tenants) biz.tenants = [];
    if (biz.tenants.includes(tenantId)) {
      this.showToast('Perusahaan ini sudah menjadi mitra aktif di gudang Anda!', 'info');
      return;
    }

    const curLvl = biz.warehouseLevel || 1;
    if (curLvl < tenant.requiredWarehouseLevel) {
      window.sound.playError();
      this.showToast(`Gudang belum memenuhi standar! Mitra ini mewajibkan Fasilitas Gudang Level ${tenant.requiredWarehouseLevel}. Tingkatkan fasilitas & slot gudang terlebih dahulu!`, 'error');
      return;
    }

    const maxSlots = Math.min(10, Math.max(biz.warehouseCapacity || 1, curLvl));
    if (biz.tenants.length >= maxSlots) {
      window.sound.playError();
      this.showToast(`Kapasitas slot gudang penuh (${biz.tenants.length}/${maxSlots})! Tingkatkan slot gudang untuk bermitra dengan perusahaan baru.`, 'error');
      return;
    }

    if (this.state.cash < tenant.contractFee) {
      window.sound.playError();
      this.showToast('Uang tunai tidak mencukupi untuk biaya persiapan fasilitas & penandatanganan kontrak!', 'error');
      return;
    }

    this.state.cash -= tenant.contractFee;
    biz.tenants.push(tenantId);
    window.sound.playUpgrade();
    this.showToast(`Kontrak kemitraan resmi dimulai dengan "${tenant.name}"! +${this.formatCompact(tenant.hourlyRent)}/jam`, 'success');
    this.saveGame();
    this.render();
    this.renderBusinessDetail(instanceId);
  },

  terminateTenantContract(instanceId, tenantId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || !biz.tenants) return;

    const idx = biz.tenants.indexOf(tenantId);
    if (idx === -1) return;

    biz.tenants.splice(idx, 1);
    window.sound.playClick();
    this.showToast('Kontrak kemitraan diakhiri. Slot gudang telah dibebaskan.', 'info');
    this.saveGame();
    this.render();
    this.renderBusinessDetail(instanceId);
  },

  adjustBankRate(id, type, val) {
    const b = this.state.businesses.find(x => x.instanceId === id);
    if (!b) return;
    if (type === 'deposit') b.depositRate = parseFloat(val);
    if (type === 'credit') b.creditRate = parseFloat(val);
    this.render();
  },

  addVaultCapital(id, amount) {
    const b = this.state.businesses.find(x => x.instanceId === id);
    if (!b) return;
    if (this.state.cash < amount) {
      window.sound.playError();
      this.showToast('Uang tunai tidak mencukupi untuk setor ke brankas bank!', 'error');
      return;
    }
    this.state.cash -= amount;
    b.vault = (b.vault || 0) + amount;
    window.sound.playCash();
    this.showToast(`Berhasil menambah cadangan brankas +${this.formatCompact(amount)}!`, 'success');
    this.render();
  },

  withdrawVaultCapital(id, amount) {
    const b = this.state.businesses.find(x => x.instanceId === id);
    if (!b) return;
    if ((b.vault || 0) < amount) {
      window.sound.playError();
      this.showToast('Cadangan brankas tidak mencukupi!', 'error');
      return;
    }
    b.vault -= amount;
    this.state.cash += amount;
    window.sound.playCash();
    this.showToast(`Berhasil menarik modal brankas ${this.formatCompact(amount)} ke kas tunai!`, 'success');
    this.render();
  },

  openBankModal(id) {
    this.bankDetailId = id;
    const b = this.state.businesses.find(x => x.instanceId === id);
    if (!b) return;

    const modal = document.getElementById('bank-modal');
    if (!modal) return;

    document.getElementById('bank-modal-title').innerText = `Manajemen ${b.name}`;
    document.getElementById('bank-vault-display').innerText = this.formatMoney(b.vault || 0);

    const custDep = this.getBankCustomerDeposits(b);
    const reqDep = this.getBankRequiredCustomerDeposits(b.level);
    const percentDep = Math.min(100, Math.floor((custDep / reqDep) * 100));
    const isReqMet = custDep >= reqDep;

    const custDepEl = document.getElementById('bank-customer-deposits');
    if (custDepEl) custDepEl.innerText = this.formatMoney(custDep);

    const reqDepEl = document.getElementById('bank-required-deposits');
    if (reqDepEl) reqDepEl.innerText = `${this.formatMoney(reqDep)} (Lvl ${b.level + 1})`;

    const percentEl = document.getElementById('bank-dpk-percent');
    if (percentEl) percentEl.innerText = `${percentDep}% ${isReqMet ? '✅ Terpenuhi' : '❌ Belum Terpenuhi'}`;

    const progEl = document.getElementById('bank-dpk-progress');
    if (progEl) {
      progEl.style.width = `${percentDep}%`;
      progEl.className = `h-full ${isReqMet ? 'bg-emerald-400' : 'bg-amber-400'} rounded-full transition-all`;
    }

    const growthRate = this.getBankDepositGrowthRate(b);
    const growthEl = document.getElementById('bank-deposit-growth-rate');
    if (growthEl) {
      growthEl.innerHTML = `<span>Pertumbuhan Otomatis:</span> <span class="font-bold text-blue-400">+${this.formatCompact(growthRate)}/jam</span>`;
    }

    const depSlider = document.getElementById('bank-dep-slider');
    const credSlider = document.getElementById('bank-cred-slider');
    const depVal = document.getElementById('bank-dep-val');
    const credVal = document.getElementById('bank-cred-val');

    depSlider.value = b.depositRate || 5.0;
    credSlider.value = b.creditRate || 11.5;
    depVal.innerText = `${(b.depositRate || 5.0).toFixed(1)}%`;
    credVal.innerText = `${(b.creditRate || 11.5).toFixed(1)}%`;

    const profit = this.calculateBankProfit(b) + this.calculateBankSecuritiesRevenue(b);
    const profitEl = document.getElementById('bank-projected-profit');
    profitEl.innerText = `${profit >= 0 ? '+' : ''}${this.formatMoney(profit)}/jam`;
    profitEl.className = `text-sm font-bold ${profit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`;

    modal.classList.remove('hidden');
  },

  closeBankModal() {
    const modal = document.getElementById('bank-modal');
    if (modal) modal.classList.add('hidden');
    this.saveGame();
    this.render();
  },

  // === FITUR ANAK USAHA SEKURITAS BANK ===

  openBankSecurities(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || biz.sectorId !== 'bank') return;

    const status = this.getBankSecuritiesStatus(biz);
    if (status.isActive) {
      this.showToast('Anak usaha sekuritas sudah aktif beroperasi!', 'info');
      return;
    }
    if (status.isLicensing) {
      const remSec = Math.max(0, Math.ceil((biz.securities.foundingInProgress.endTime - Date.now()) / 1000));
      this.showToast(`Izin pendirian sekuritas sedang diproses OJK & BEI! Tersisa ${this.formatDuration(remSec)}.`, 'warning');
      return;
    }
    if (!status.dpkMet) {
      window.sound.playError();
      this.showToast(`⚠️ DPK Bank belum mencukupi! Minimal ${this.formatCompact(status.reqDpk)} (Saat ini: ${this.formatCompact(status.custDep)}).`, 'error');
      return;
    }
    if (!status.stockMet) {
      window.sound.playError();
      this.showToast(`⚠️ Nilai portofolio saham Anda belum mencukupi! Minimal ${this.formatCompact(status.reqStock)} (Saat ini: ${this.formatCompact(status.stockVal)}). Beli saham di menu Investasi!`, 'error');
      return;
    }
    if (this.state.cash < status.foundingCost) {
      window.sound.playError();
      this.showToast(`Kas tunai tidak cukup untuk modal disetor pendirian sekuritas (${this.formatCompact(status.foundingCost)})!`, 'error');
      return;
    }

    const durSec = status.cfg.LICENSING_DURATION_SEC || 45;
    const now = Date.now();
    this.state.cash -= status.foundingCost;
    biz.securities.foundingInProgress = {
      startTime: now,
      endTime: now + durSec * 1000
    };

    window.sound.playUpgrade();
    this.showToast(`📊 Pengajuan izin Anak Usaha Sekuritas ke OJK & BEI dimulai! Estimasi selesai: ${this.formatDuration(durSec)}.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  upgradeBankSecurities(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || biz.sectorId !== 'bank') return;

    const status = this.getBankSecuritiesStatus(biz);
    if (!status.isActive || !status.nextStage) {
      this.showToast('Anak usaha sekuritas telah mencapai tingkat institusional tertinggi!', 'info');
      return;
    }
    if (status.isUpgrading) {
      const remSec = Math.max(0, Math.ceil((biz.securities.upgradeInProgress.endTime - Date.now()) / 1000));
      this.showToast(`Ekspansi sekuritas sedang berlangsung! Tersisa ${this.formatDuration(remSec)}.`, 'warning');
      return;
    }
    if (this.state.cash < status.nextStage.upgradeCost) {
      window.sound.playError();
      this.showToast(`Kas tunai tidak cukup untuk ekspansi sekuritas! Butuh ${this.formatCompact(status.nextStage.upgradeCost)}.`, 'error');
      return;
    }

    const durSec = status.nextStage.upgradeDuration || 60;
    const now = Date.now();
    this.state.cash -= status.nextStage.upgradeCost;
    biz.securities.upgradeInProgress = {
      targetLevel: status.nextStage.level,
      startTime: now,
      endTime: now + durSec * 1000
    };

    window.sound.playUpgrade();
    this.showToast(`📈 Ekspansi Anak Usaha Sekuritas ke Level ${status.nextStage.level} dimulai! Estimasi: ${this.formatDuration(durSec)}.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  // === FITUR PERUSAHAAN HEDGE FUND GLOBAL ===

  setHedgeFundStrategy(instanceId, strategyId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || biz.sectorId !== 'hedge_fund') return;
    if (typeof HEDGE_FUND_STRATEGIES === 'undefined') return;

    const strat = HEDGE_FUND_STRATEGIES.find(s => s.id === strategyId);
    if (!strat) return;

    if ((biz.level || 1) < strat.minLevel) {
      window.sound.playError();
      this.showToast(`Strategi "${strat.name}" membutuhkan Hedge Fund Level ${strat.minLevel}!`, 'error');
      return;
    }

    biz.strategyId = strat.id;
    const swing = (Math.random() - 0.45) * strat.volatility * 1.4;
    biz.marketAlpha = Number(Math.max(0.70, Math.min(1.50, 1.0 + swing)).toFixed(2));

    window.sound.playClick();
    this.showToast(`${strat.icon} Strategi Hedge Fund diubah ke "${strat.name}"!`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  addHedgeFundCapital(instanceId, amount) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || biz.sectorId !== 'hedge_fund') return;

    const reqAum = this.getHedgeFundRequiredAum(biz.level || 1);
    const totalAum = (biz.ownCapital || 0) + (biz.investorAum || 0);
    const room = Math.max(0, reqAum - totalAum);
    if (room <= 0) {
      window.sound.playError();
      this.showToast(`Total AUM Hedge Fund sudah mentok di batas level ini (${this.formatCompact(reqAum)})! Upgrade level Hedge Fund terlebih dahulu.`, 'warning');
      return;
    }

    const deposit = Math.min(amount, room);
    if (this.state.cash < deposit) {
      window.sound.playError();
      this.showToast(`Uang tunai tidak cukup untuk setor modal (${this.formatCompact(deposit)})!`, 'error');
      return;
    }

    this.state.cash -= deposit;
    biz.ownCapital = (biz.ownCapital || 0) + deposit;
    window.sound.playCash();
    if (deposit < amount) {
      this.showToast(`Setor modal disesuaikan +${this.formatCompact(deposit)} karena AUM sudah menyentuh batas level (${this.formatCompact(reqAum)}).`, 'info');
    } else {
      this.showToast(`Berhasil menyetor modal sendiri +${this.formatCompact(deposit)} ke Hedge Fund!`, 'success');
    }
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  toggleHedgeFundInvestorIntake(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || biz.sectorId !== 'hedge_fund') return;

    biz.acceptingInvestors = biz.acceptingInvestors === false ? true : false;
    window.sound.playClick();
    this.showToast(
      biz.acceptingInvestors
        ? '🟢 Penerimaan dana nasabah (LP) dibuka kembali!'
        : '🔴 Penerimaan dana nasabah (LP) ditutup. Dana investor otomatis berhenti bertambah.',
      'info'
    );
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  withdrawHedgeFundCapital(instanceId, amount) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || biz.sectorId !== 'hedge_fund') return;
    const curOwn = biz.ownCapital || 0;
    if (curOwn < amount) {
      window.sound.playError();
      this.showToast('Modal sendiri (GP Capital) di Hedge Fund tidak mencukupi!', 'error');
      return;
    }

    biz.ownCapital = curOwn - amount;
    this.state.cash += amount;
    window.sound.playCash();
    this.showToast(`Berhasil menarik modal ${this.formatCompact(amount)} ke kas tunai!`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  // === FITUR STUDIO GAME & SOFTWARE HOUSE ===

  hireTechEmployee(instanceId, roleId, count = 1) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;

    if (!biz.employees) biz.employees = { dev: 0, lead: 0, designer: 0, tester: 0 };
    biz.workstations = biz.workstations || 15;

    const totalEmpl = this.getTechTotalEmployees(biz);
    if (totalEmpl + count > biz.workstations) {
      window.sound.playError();
      this.showToast(`Kapasitas workstation tidak cukup! Tersedia ${biz.workstations - totalEmpl} meja kosong. Upgrade kantor untuk menambah workstation.`, 'error');
      return;
    }

    const roleDef = TECH_ROLES.find(r => r.id === roleId);
    if (!roleDef) return;

    const totalCost = roleDef.hireCost * count;
    if (this.state.cash < totalCost) {
      window.sound.playError();
      this.showToast(`Uang tunai tidak cukup untuk rekrutmen ${count} ${roleDef.title}! Butuh ${this.formatCompact(totalCost)}`, 'error');
      return;
    }

    this.state.cash -= totalCost;
    biz.employees[roleId] = (biz.employees[roleId] || 0) + count;
    window.sound.playCash();
    this.showToast(`Berhasil merekrut ${count} ${roleDef.title}! Total sekarang: ${biz.employees[roleId]} orang.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  fireTechEmployee(instanceId, roleId, count = 1) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || !biz.employees) return;

    const currentCount = biz.employees[roleId] || 0;
    if (currentCount < count) {
      this.showToast('Jumlah karyawan tidak mencukupi untuk diberhentikan!', 'error');
      return;
    }

    // Cegah PHK jika proyek yang sedang berjalan membutuhkan peran ini
    if (biz.activeProject && !biz.activeProject.completed) {
      const proj = TECH_PROJECTS_CATALOG.find(p => p.id === biz.activeProject.projectId);
      if (proj && proj.req && (currentCount - count) < (proj.req[roleId] || 0)) {
        window.sound.playError();
        this.showToast(`Tidak dapat mem-PHK karyawan! Proyek "${proj.name}" yang sedang berjalan membutuhkan minimal ${proj.req[roleId]} ${roleId}.`, 'error');
        return;
      }
    }

    biz.employees[roleId] -= count;
    const roleDef = TECH_ROLES.find(r => r.id === roleId);
    window.sound.playClick();
    this.showToast(`${count} ${roleDef ? roleDef.title : roleId} telah diberhentikan. Workstation kini kosong & beban gaji berkurang.`, 'info');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  upgradeOffice(instanceId, officeTypeId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;

    if (biz.officeUpgradeInProgress) {
      const remSec = Math.max(0, Math.ceil((biz.officeUpgradeEndTime - Date.now()) / 1000));
      this.showToast(`Proyek renovasi kantor sedang berlangsung! Tersisa ${this.formatDuration(remSec)}.`, 'warning');
      return;
    }

    const officeType = TECH_OFFICE_TYPES.find(o => o.id === officeTypeId);
    if (!officeType) return;

    if (this.state.cash < officeType.cost) {
      window.sound.playError();
      this.showToast(`Uang tunai tidak cukup untuk renovasi kantor! Butuh ${this.formatCompact(officeType.cost)}`, 'error');
      return;
    }

    this.state.cash -= officeType.cost;
    biz.officeUpgradeInProgress = true;
    biz.officeUpgradeType = officeTypeId;
    biz.officeUpgradeStartTime = Date.now();
    biz.officeUpgradeEndTime = Date.now() + officeType.durationSeconds * 1000;
    biz.officeUpgradeAddedWorkstations = officeType.addedWorkstations;
    biz.officeUpgradeTargetWorkstations = (biz.workstations || 15) + officeType.addedWorkstations;

    window.sound.playUpgrade();
    this.showToast(`Proyek renovasi "${officeType.name}" dimulai (+${officeType.addedWorkstations} workstation)! Estimasi: ${this.formatDuration(officeType.durationSeconds)}.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  startTechProject(instanceId, projectId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;

    if (biz.activeProject) {
      if (biz.activeProject.completed) {
        this.showToast('Klaim pembayaran proyek sebelumnya terlebih dahulu sebelum mengambil proyek baru!', 'warning');
      } else {
        const remSec = Math.max(0, Math.ceil((biz.activeProject.endTime - Date.now()) / 1000));
        this.showToast(`Tim sedang mengerjakan proyek lain! Selesai dalam ${this.formatDuration(remSec)}.`, 'warning');
      }
      return;
    }

    const proj = TECH_PROJECTS_CATALOG.find(p => p.id === projectId);
    if (!proj) return;

    if (!biz.employees) biz.employees = { dev: 0, lead: 0, designer: 0, tester: 0 };

    const req = proj.req;
    const missing = [];
    if ((biz.employees.dev || 0) < req.dev) missing.push(`${req.dev - (biz.employees.dev || 0)} Developer`);
    if ((biz.employees.lead || 0) < req.lead) missing.push(`${req.lead - (biz.employees.lead || 0)} Team Lead`);
    if ((biz.employees.designer || 0) < req.designer) missing.push(`${req.designer - (biz.employees.designer || 0)} Designer`);
    if ((biz.employees.tester || 0) < req.tester) missing.push(`${req.tester - (biz.employees.tester || 0)} Tester`);

    if (missing.length > 0) {
      window.sound.playError();
      this.showToast(`Syarat tim belum lengkap! Kurang: ${missing.join(', ')}. Rekrut karyawan di tab Tim Karyawan!`, 'error');
      return;
    }

    biz.activeProject = {
      projectId: proj.id,
      name: proj.name,
      reward: proj.reward,
      startTime: Date.now(),
      endTime: Date.now() + proj.durationSeconds * 1000,
      durationSeconds: proj.durationSeconds,
      completed: false
    };

    window.sound.playClick();
    this.showToast(`🚀 Proyek "${proj.name}" resmi dikerjakan tim! Estimasi selesai: ${this.formatDuration(proj.durationSeconds)}.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  claimTechProject(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || !biz.activeProject) return;

    const now = Date.now();
    if (!biz.activeProject.completed && now < biz.activeProject.endTime) {
      const remSec = Math.max(0, Math.ceil((biz.activeProject.endTime - now) / 1000));
      this.showToast(`Proyek belum selesai! Tim masih bekerja keras (Tersisa ${this.formatDuration(remSec)}).`, 'info');
      return;
    }

    const reward = biz.activeProject.reward;
    const projName = biz.activeProject.name || this.getProjectName(biz.activeProject.projectId);

    this.state.cash += reward;
    this.state.totalEarnedLifetime += reward;
    biz.allTimeEarnings = (biz.allTimeEarnings || 0) + reward;
    if (!this.state.stats) this.state.stats = {};
    this.state.stats.businessEarnings = (this.state.stats.businessEarnings || 0) + reward;
    biz.completedProjectsCount = (biz.completedProjectsCount || 0) + 1;
    biz.activeProject = null;

    window.sound.playCash();
    this.showToast(`🎉 Luar Biasa! Proyek "${projName}" resmi rampung. Honor kontrak ${this.formatMoney(reward)} telah masuk ke rekening kas Anda!`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  getProjectName(projectId) {
    if (typeof TECH_PROJECTS_CATALOG !== 'undefined') {
      const p = TECH_PROJECTS_CATALOG.find(x => x.id === projectId);
      if (p) return p.name;
    }
    return 'Proyek Software';
  },

  // ==========================================
  // ==========================================
  // METODE BISNIS MASKAPAI PENERBANGAN (PER BENUA)
  // ==========================================

  setAirlineContinent(instanceId, continentId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;
    biz.selectedContinentId = continentId;
    if (window.sound) window.sound.playClick();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  buyAirlineContinentLicense(instanceId, continentId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;
    if (typeof AIRLINE_CONTINENTS === 'undefined') return;

    const cont = AIRLINE_CONTINENTS.find(c => c.id === continentId);
    if (!cont) return;

    if (!Array.isArray(biz.unlockedContinents)) biz.unlockedContinents = [];
    if (biz.unlockedContinents.includes(continentId)) {
      this.showToast(`Lisensi Benua ${cont.name} sudah Anda miliki!`, 'info');
      return;
    }

    if (this.state.cash < cont.licenseCost) {
      window.sound.playError();
      this.showToast(`Kas tunai belum cukup membeli Lisensi Benua ${cont.name}! Butuh ${this.formatMoney(cont.licenseCost)}`, 'error');
      return;
    }

    this.state.cash -= cont.licenseCost;
    biz.unlockedContinents.push(continentId);
    biz.selectedContinentId = continentId;

    const originHub = typeof AIRLINE_AIRPORTS_CATALOG !== 'undefined'
      ? AIRLINE_AIRPORTS_CATALOG.find(a => a.id === cont.originHubId)
      : null;

    window.sound.playUpgrade();
    this.showToast(
      `🌍 Lisensi Benua ${cont.name} resmi dibuka! Hub titik awal ${originHub ? `${originHub.code} (${originHub.city})` : ''} kini siap digunakan.`,
      'success'
    );
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  buyAirlinePlane(instanceId, modelId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;
    if (typeof AIRLINE_AIRCRAFT_CATALOG === 'undefined') return;

    const model = AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === modelId);
    if (!model) return;

    if (this.state.cash < model.price) {
      window.sound.playError();
      this.showToast(`Uang kas tidak cukup untuk membeli ${model.name}! Butuh ${this.formatMoney(model.price)}`, 'error');
      return;
    }

    this.state.cash -= model.price;
    if (!biz.planes) biz.planes = [];

    const newPlane = {
      id: 'plane_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      modelId: model.id,
      isGrounded: false,
      airworthyHoursLeft: model.maintenanceIntervalHours || 20,
      maintenanceInProgress: null,
      purchasedAt: Date.now()
    };
    biz.planes.push(newPlane);

    window.sound.playCash();
    this.showToast(`✈️ Berhasil membeli armada pesawat baru: ${model.name}! Siap dipakai untuk Launch Flight.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  sellAirlinePlane(instanceId, planeId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || !Array.isArray(biz.planes)) return;

    const planeIdx = biz.planes.findIndex(p => p.id === planeId);
    if (planeIdx === -1) return;
    const plane = biz.planes[planeIdx];

    const stats = this.getAirlineOperatingStats(biz);
    if (stats.assignedPlaneIds && stats.assignedPlaneIds.has(plane.id)) {
      window.sound.playError();
      this.showToast('⚠️ Pesawat sedang bertugas di rute penerbangan! Hentikan rute tersebut terlebih dahulu sebelum menjual.', 'error');
      return;
    }

    if (plane.maintenanceInProgress) {
      window.sound.playError();
      this.showToast('⚠️ Pesawat sedang menjalani maintenance di hangar. Tunggu sampai selesai sebelum menjual.', 'error');
      return;
    }

    const model = typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined'
      ? AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === plane.modelId)
      : null;
    const sellPrice = model ? Math.round(model.price * 0.75) : 0;

    biz.planes.splice(planeIdx, 1);
    this.state.cash += sellPrice;

    window.sound.playCash();
    this.showToast(`💸 Berhasil menjual ${model ? model.name : 'pesawat'} seharga ${this.formatCompact(sellPrice)}!`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  rentAirlineAirport(instanceId, airportId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;
    if (typeof AIRLINE_AIRPORTS_CATALOG === 'undefined' || typeof AIRLINE_CONTINENTS === 'undefined') return;

    const airport = AIRLINE_AIRPORTS_CATALOG.find(a => a.id === airportId);
    if (!airport || airport.isOriginHub) return;

    if (!Array.isArray(biz.unlockedContinents)) biz.unlockedContinents = [];
    if (!biz.unlockedContinents.includes(airport.continentId)) {
      const cont = AIRLINE_CONTINENTS.find(c => c.id === airport.continentId);
      window.sound.playError();
      this.showToast(`🔒 Anda harus membeli Lisensi Benua ${cont ? cont.name : airport.continentId} terlebih dahulu!`, 'error');
      return;
    }

    if (!biz.rentedAirports) biz.rentedAirports = {};
    if (!biz.airportSignings) biz.airportSignings = {};

    if (biz.rentedAirports[airportId]) {
      this.showToast(`Bandara ${airport.name} (${airport.code}) sudah Anda sewa!`, 'info');
      return;
    }
    if (biz.airportSignings[airportId]) {
      const remSec = Math.max(0, Math.ceil((biz.airportSignings[airportId].endTime - Date.now()) / 1000));
      this.showToast(`Kontrak sewa ${airport.code} sedang dalam proses tanda tangan (${this.formatDuration(remSec)}).`, 'warning');
      return;
    }

    const stats = this.getAirlineOperatingStats(biz);
    const maxPerCountry = typeof AIRLINE_MAX_RENTED_PER_COUNTRY !== 'undefined' ? AIRLINE_MAX_RENTED_PER_COUNTRY : 3;
    const countryCount = stats.countryRentedCounts[airport.country] || 0;
    if (countryCount >= maxPerCountry) {
      window.sound.playError();
      this.showToast(`⚠️ Batas sewa tercapai! Maksimal hanya ${maxPerCountry} bandara yang bisa disewa di negara ${airport.country}.`, 'error');
      return;
    }

    if (this.state.cash < airport.rentCost) {
      window.sound.playError();
      this.showToast(`Kas tunai tidak cukup untuk biaya sewa bandara ${airport.code}! Butuh ${this.formatMoney(airport.rentCost)}.`, 'error');
      return;
    }

    const dur = airport.contractDurationSeconds || 45;
    const now = Date.now();
    this.state.cash -= airport.rentCost;
    biz.airportSignings[airportId] = {
      airportId: airport.id,
      startTime: now,
      endTime: now + dur * 1000,
      durationSeconds: dur
    };

    window.sound.playClick();
    this.showToast(`📝 Proses Contract Signing sewa bandara ${airport.name} (${airport.code}) dimulai! Estimasi: ⏱️ ${this.formatDuration(dur)}.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  checkAirportLaunchReadiness(biz, airport) {
    const stats = this.getAirlineOperatingStats(biz);
    const planes = biz.planes || [];
    const availablePlanes = planes.filter(p => !p.isGrounded && !p.maintenanceInProgress && !stats.assignedPlaneIds.has(p.id));
    const reqs = Array.isArray(airport.requiredPlanes) ? airport.requiredPlanes : [];
    const details = [];
    const pickedPlaneIds = [];
    let allMet = true;

    reqs.forEach(req => {
      const matching = availablePlanes.filter(p => {
        if (pickedPlaneIds.includes(p.id)) return false;
        const m = typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined' ? AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === p.modelId) : null;
        return m && m.category === req.category;
      });
      const met = matching.length >= req.count;
      if (!met) allMet = false;
      const chosen = matching.slice(0, req.count);
      chosen.forEach(p => pickedPlaneIds.push(p.id));
      details.push({
        category: req.category,
        needed: req.count,
        available: matching.length,
        met
      });
    });

    return { allMet, details, pickedPlaneIds };
  },

  launchAirlineFlight(instanceId, airportId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || !biz.rentedAirports || !biz.rentedAirports[airportId]) return;
    if (typeof AIRLINE_AIRPORTS_CATALOG === 'undefined' || typeof AIRCRAFT_CATEGORIES === 'undefined') return;

    const airport = AIRLINE_AIRPORTS_CATALOG.find(a => a.id === airportId);
    if (!airport) return;

    const apState = biz.rentedAirports[airportId];
    if (apState.launched) {
      this.showToast(`Penerbangan ke ${airport.code} sudah mengudara!`, 'info');
      return;
    }

    const readiness = this.checkAirportLaunchReadiness(biz, airport);
    if (!readiness.allMet) {
      const missingText = readiness.details
        .filter(d => !d.met)
        .map(d => {
          const cat = AIRCRAFT_CATEGORIES[d.category] || { shortName: d.category };
          return `${d.needed - d.available}× ${cat.shortName}`;
        })
        .join(', ');
      window.sound.playError();
      this.showToast(`⚠️ Armada laik terbang yang menganggur belum memenuhi syarat! Kurang: ${missingText}. Beli pesawat di Tab Beli Pesawat terlebih dahulu!`, 'error');
      return;
    }

    apState.launched = true;
    apState.assignedPlaneIds = readiness.pickedPlaneIds;
    apState.launchedAt = Date.now();

    const cont = typeof AIRLINE_CONTINENTS !== 'undefined' ? AIRLINE_CONTINENTS.find(c => c.id === airport.continentId) : null;
    const origin = cont ? AIRLINE_AIRPORTS_CATALOG.find(a => a.id === cont.originHubId) : null;

    window.sound.playUpgrade();
    this.showToast(
      `🛫 Launch Flight ${origin ? origin.code : 'HUB'} ⇄ ${airport.code} berhasil! Penerbangan resmi beroperasi (+${this.formatCompact(airport.hourlyRevenue)}/jam).`,
      'success'
    );
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  recallAirlineFlight(instanceId, airportId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || !biz.rentedAirports || !biz.rentedAirports[airportId]) return;
    const apState = biz.rentedAirports[airportId];
    if (!apState.launched) return;

    apState.launched = false;
    apState.assignedPlaneIds = [];

    window.sound.playClick();
    this.showToast('🛬 Penerbangan dihentikan sementara dan pesawat ditarik kembali ke armada menganggur.', 'info');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  buyAirlineInternationalLicense(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;
    if (typeof AIRLINE_INTERNATIONAL_CONFIG === 'undefined') return;

    if (biz.internationalLicense) {
      this.showToast('Lisensi Penerbangan Internasional sudah aktif!', 'info');
      return;
    }

    const stats = this.getAirlineOperatingStats(biz);
    if (!stats.allContinentsUnlocked || !stats.allAirportsRented) {
      window.sound.playError();
      this.showToast(
        `🔒 Syarat belum lengkap! Buka semua kawasan (${stats.unlockedContinentsCount}/${stats.totalContinentsCount}) & sewa semua bandara (${stats.rentedAirportsCount}/${stats.totalRentableAirportsCount}) terlebih dahulu.`,
        'error'
      );
      return;
    }

    const cost = AIRLINE_INTERNATIONAL_CONFIG.licenseCost || 1500000000000;
    if (this.state.cash < cost) {
      window.sound.playError();
      this.showToast(`Kas tunai belum cukup membeli Lisensi Internasional! Butuh ${this.formatMoney(cost)}.`, 'error');
      return;
    }

    this.state.cash -= cost;
    biz.internationalLicense = true;
    if (!biz.internationalRoutes || typeof biz.internationalRoutes !== 'object') {
      biz.internationalRoutes = {};
    }

    window.sound.playUpgrade();
    this.showToast('🌍 Selamat! Lisensi Penerbangan Internasional resmi dibuka! Hub Utama CGK siap melayani semua negara di 7 benua.', 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  launchAirlineInternationalFlight(instanceId, routeId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;
    if (!biz.internationalLicense) {
      window.sound.playError();
      this.showToast('🔒 Beli Lisensi Penerbangan Internasional terlebih dahulu!', 'error');
      return;
    }
    if (typeof AIRLINE_INTERNATIONAL_ROUTES === 'undefined' || typeof AIRCRAFT_CATEGORIES === 'undefined') return;

    const route = AIRLINE_INTERNATIONAL_ROUTES.find(r => r.id === routeId);
    if (!route) return;

    if (!biz.internationalRoutes || typeof biz.internationalRoutes !== 'object') {
      biz.internationalRoutes = {};
    }
    if (biz.internationalRoutes[routeId] && biz.internationalRoutes[routeId].launched) {
      this.showToast(`Penerbangan internasional CGK ⇄ ${route.code} sudah aktif!`, 'info');
      return;
    }

    const readiness = this.checkAirportLaunchReadiness(biz, route);
    if (!readiness.allMet) {
      const missingText = readiness.details
        .filter(d => !d.met)
        .map(d => {
          const cat = AIRCRAFT_CATEGORIES[d.category] || { shortName: d.category };
          return `${d.needed - d.available}× ${cat.shortName}`;
        })
        .join(', ');
      window.sound.playError();
      this.showToast(`⚠️ Armada menganggur belum mencukupi! Kurang: ${missingText}. Beli pesawat di Tab Beli Pesawat.`, 'error');
      return;
    }

    biz.internationalRoutes[routeId] = {
      launched: true,
      assignedPlaneIds: readiness.pickedPlaneIds,
      launchedAt: Date.now()
    };

    window.sound.playUpgrade();
    this.showToast(`🌍 Penerbangan Internasional CGK ⇄ ${route.code} (${route.country}) resmi mengudara (+${this.formatCompact(route.hourlyRevenue)}/jam)!`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  recallAirlineInternationalFlight(instanceId, routeId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || !biz.internationalRoutes || !biz.internationalRoutes[routeId]) return;
    biz.internationalRoutes[routeId].launched = false;
    biz.internationalRoutes[routeId].assignedPlaneIds = [];

    window.sound.playClick();
    this.showToast('🛬 Penerbangan internasional dihentikan sementara dan pesawat dikembalikan ke armada menganggur.', 'info');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  startPlaneMaintenance(instanceId, planeId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || !Array.isArray(biz.planes)) return;

    const plane = biz.planes.find(p => p.id === planeId);
    if (!plane) return;

    if (plane.maintenanceInProgress) {
      const remSec = Math.max(0, Math.ceil((plane.maintenanceInProgress.endTime - Date.now()) / 1000));
      this.showToast(`Pesawat ini sedang menjalani maintenance di hangar! Tersisa ${this.formatDuration(remSec)}.`, 'warning');
      return;
    }

    const model = typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined' ? AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === plane.modelId) : null;
    if (!model) return;

    const maxHours = model.maintenanceIntervalHours || 20;
    const leftHours = typeof plane.airworthyHoursLeft === 'number' ? plane.airworthyHoursLeft : maxHours;
    if (!plane.isGrounded && leftHours >= maxHours) {
      this.showToast(`${model.name} masih dalam kondisi 100% laik terbang!`, 'info');
      return;
    }

    const usedRatio = plane.isGrounded ? 1.0 : Math.max(0.25, (maxHours - leftHours) / maxHours);
    const serviceCost = Math.round((model.maintenanceCost || 100000000) * usedRatio);

    if (this.state.cash < serviceCost) {
      window.sound.playError();
      this.showToast(`Kas tunai tidak cukup untuk biaya maintenance (${this.formatMoney(serviceCost)})!`, 'error');
      return;
    }

    const durSec = model.maintenanceDurationSeconds || 30;
    const now = Date.now();
    this.state.cash -= serviceCost;
    biz.allTimeEarnings = (biz.allTimeEarnings || 0) - serviceCost;
    plane.isGrounded = true;
    plane.maintenanceInProgress = {
      startTime: now,
      endTime: now + durSec * 1000,
      durationSeconds: durSec,
      cost: serviceCost
    };

    window.sound.playCash();
    this.showToast(`🔧 ${model.name} masuk hangar maintenance (${this.formatDuration(durSec)}) • Biaya: ${this.formatCompact(serviceCost)}.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  payAirlineMaintenance(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;

    const planesToService = (biz.planes || []).filter(p => p.isGrounded && !p.maintenanceInProgress);
    if (planesToService.length === 0) {
      this.showToast('Tidak ada pesawat grounded yang menunggu maintenance saat ini.', 'info');
      return;
    }

    let totalCost = 0;
    planesToService.forEach(p => {
      const model = typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined' ? AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === p.modelId) : null;
      if (model) totalCost += model.maintenanceCost || 0;
    });

    if (this.state.cash < totalCost) {
      window.sound.playError();
      this.showToast(`Uang kas tidak cukup untuk biaya maintenance ${planesToService.length} pesawat (${this.formatMoney(totalCost)})!`, 'error');
      return;
    }

    const now = Date.now();
    this.state.cash -= totalCost;
    biz.allTimeEarnings = (biz.allTimeEarnings || 0) - totalCost;

    let maxDur = 0;
    planesToService.forEach(p => {
      const model = typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined' ? AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === p.modelId) : null;
      const durSec = (model && model.maintenanceDurationSeconds) || 30;
      if (durSec > maxDur) maxDur = durSec;
      p.isGrounded = true;
      p.maintenanceInProgress = {
        startTime: now,
        endTime: now + durSec * 1000,
        durationSeconds: durSec,
        cost: model ? model.maintenanceCost : 0
      };
    });

    window.sound.playCash();
    this.showToast(`🔧 ${planesToService.length} pesawat masuk hangar maintenance! Estimasi selesai hingga ${this.formatDuration(maxDur)}.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  toggleAirlineAutoMaintenance(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;

    biz.autoMaintenance = !biz.autoMaintenance;
    window.sound.playClick();
    this.showToast(
      biz.autoMaintenance
        ? '✅ Auto-Maintenance diaktifkan (Biaya servis dipotong otomatis per jam saat kas cukup).'
        : '⚠️ Auto-Maintenance dinonaktifkan (Pesawat akan otomatis Grounded saat jam terbang habis dan wajib servis di hangar)!',
      'info'
    );
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  buyOilFacility(instanceId, facilityId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || (biz.sectorId !== 'oil' && !BUSINESS_SECTORS.find(s => s.sectorId === biz.sectorId)?.isOil)) return;

    const fac = OIL_FACILITIES_CATALOG.find(f => f.id === facilityId);
    if (!fac) return;

    if (this.state.cash < fac.cost) {
      window.sound.playError();
      this.showToast(`Saldo kas Anda tidak mencukupi untuk membangun "${fac.name}" (${this.formatMoney(fac.cost)})!`, 'error');
      return;
    }

    this.state.cash -= fac.cost;
    if (!Array.isArray(biz.facilities)) biz.facilities = [];
    const existing = biz.facilities.find(f => f.id === facilityId);
    if (existing) {
      existing.count = (existing.count || 1) + 1;
    } else {
      biz.facilities.push({ id: facilityId, count: 1 });
    }

    window.sound.playUpgrade();
    this.showToast(`🏗️ Fasilitas "${fac.name}" berhasil dibangun! Kapasitas produksi bertambah +${this.formatCompact(fac.oilBblPerHour)} Bbl/j & +${this.formatCompact(fac.gasBoePerHour)} BOE/j.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  signOilContract(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || (biz.sectorId !== 'oil' && !BUSINESS_SECTORS.find(s => s.sectorId === biz.sectorId)?.isOil)) return;

    if (biz.contractSigningInProgress) {
      const remSec = Math.max(0, Math.ceil((biz.contractSigningInProgress.endTime - Date.now()) / 1000));
      this.showToast(`Negosiasi kontrak pasokan migas masih berlangsung! Tersisa ${this.formatDuration(remSec)}.`, 'warning');
      return;
    }

    if (!Array.isArray(biz.contracts)) biz.contracts = [];
    const nextIndex = biz.contracts.length;
    if (nextIndex >= OIL_CONTRACTS_CATALOG.length) {
      this.showToast('Seluruh kontrak pasokan migas strategis telah ditandatangani!', 'info');
      return;
    }

    const targetContract = OIL_CONTRACTS_CATALOG[nextIndex];
    const stats = this.getOilProductionStats(biz);

    if (stats.totalOilBblPerHour < targetContract.reqOilBbl || stats.totalGasBoePerHour < targetContract.reqGasBoe) {
      window.sound.playError();
      this.showToast(`⚠️ Kapasitas produksi belum memenuhi kuota minimum kontrak! Butuh ${targetContract.reqOilBbl.toLocaleString('id-ID')} Bbl/j (Saat ini: ${stats.totalOilBblPerHour.toLocaleString('id-ID')}) & ${targetContract.reqGasBoe.toLocaleString('id-ID')} BOE/j (Saat ini: ${stats.totalGasBoePerHour.toLocaleString('id-ID')}). Bangun fasilitas produksi terlebih dahulu!`, 'error');
      return;
    }

    const tenderFee = targetContract.tenderFee !== undefined ? targetContract.tenderFee : (targetContract.cost || 0);
    if (this.state.cash < tenderFee) {
      window.sound.playError();
      this.showToast(`Saldo kas Anda tidak mencukupi untuk biaya tender kontrak (${this.formatMoney(tenderFee)})!`, 'error');
      return;
    }

    this.state.cash -= tenderFee;
    const duration = targetContract.durationSeconds || 300;
    const now = Date.now();
    biz.contractSigningInProgress = {
      contractId: targetContract.id,
      startTime: now,
      duration: duration,
      endTime: now + duration * 1000
    };

    window.sound.playCash();
    this.showToast(`📑 Berkas tender diajukan ke ${targetContract.partner}! Negosiasi & legalisasi kontrak diperkirakan selesai dalam ${this.formatDuration(duration)}.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  buyMiningFacility(instanceId, facilityId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || (biz.sectorId !== 'mining' && !BUSINESS_SECTORS.find(s => s.sectorId === biz.sectorId)?.isMining)) return;

    const fac = MINING_FACILITIES_CATALOG.find(f => f.id === facilityId);
    if (!fac) return;

    if (this.state.cash < fac.cost) {
      window.sound.playError();
      this.showToast(`Saldo kas Anda tidak mencukupi untuk pengadaan "${fac.name}" (${this.formatMoney(fac.cost)})!`, 'error');
      return;
    }

    this.state.cash -= fac.cost;
    if (!Array.isArray(biz.facilities)) biz.facilities = [];
    const existing = biz.facilities.find(f => f.id === facilityId);
    if (existing) {
      existing.count = (existing.count || 1) + 1;
    } else {
      biz.facilities.push({ id: facilityId, count: 1 });
    }

    window.sound.playUpgrade();
    this.showToast(`⛏️ Fasilitas "${fac.name}" berhasil dioperasikan! Kapasitas tambang bertambah +${this.formatCompact(fac.nickelTonPerHour)} Ton/j & +${this.formatCompact(fac.goldKgPerHour)} Kg/j.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  signMiningContract(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz || (biz.sectorId !== 'mining' && !BUSINESS_SECTORS.find(s => s.sectorId === biz.sectorId)?.isMining)) return;

    if (biz.contractSigningInProgress) {
      const remSec = Math.max(0, Math.ceil((biz.contractSigningInProgress.endTime - Date.now()) / 1000));
      this.showToast(`Negosiasi kontrak pasokan mineral masih berlangsung! Tersisa ${this.formatDuration(remSec)}.`, 'warning');
      return;
    }

    if (!Array.isArray(biz.contracts)) biz.contracts = [];
    const nextIndex = biz.contracts.length;
    if (nextIndex >= MINING_CONTRACTS_CATALOG.length) {
      this.showToast('Seluruh kontrak pasokan mineral strategis telah ditandatangani!', 'info');
      return;
    }

    const targetContract = MINING_CONTRACTS_CATALOG[nextIndex];
    const stats = this.getMiningProductionStats(biz);

    if (stats.totalNickelTonPerHour < targetContract.reqNickelTon || stats.totalGoldKgPerHour < targetContract.reqGoldKg) {
      window.sound.playError();
      this.showToast(`⚠️ Kapasitas produksi belum memenuhi kuota minimum kontrak! Butuh ${targetContract.reqNickelTon.toLocaleString('id-ID')} Ton/j (Saat ini: ${stats.totalNickelTonPerHour.toLocaleString('id-ID')}) & ${targetContract.reqGoldKg.toLocaleString('id-ID')} Kg/j (Saat ini: ${stats.totalGoldKgPerHour.toLocaleString('id-ID')}). Bangun fasilitas tambang terlebih dahulu!`, 'error');
      return;
    }

    const tenderFee = targetContract.tenderFee !== undefined ? targetContract.tenderFee : (targetContract.cost || 0);
    if (this.state.cash < tenderFee) {
      window.sound.playError();
      this.showToast(`Saldo kas Anda tidak mencukupi untuk biaya tender kontrak (${this.formatMoney(tenderFee)})!`, 'error');
      return;
    }

    this.state.cash -= tenderFee;
    const duration = targetContract.durationSeconds || 300;
    const now = Date.now();
    biz.contractSigningInProgress = {
      contractId: targetContract.id,
      startTime: now,
      duration: duration,
      endTime: now + duration * 1000
    };

    window.sound.playCash();
    this.showToast(`📑 Berkas tender diajukan ke ${targetContract.partner}! Negosiasi & klausul suplai diperkirakan selesai dalam ${this.formatDuration(duration)}.`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(instanceId);
  },

  // ==========================================
  // FITUR: GANTI NAMA PERUSAHAAN (RENAME)
  // ==========================================
  openRenameBusinessModal(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;
    this.pendingRenameBizId = instanceId;
    const modal = document.getElementById('rename-biz-modal');
    const input = document.getElementById('rename-biz-name-input');
    if (input) input.value = biz.name || '';
    if (modal) modal.classList.remove('hidden');
  },

  closeRenameBizModal() {
    this.pendingRenameBizId = null;
    const modal = document.getElementById('rename-biz-modal');
    if (modal) modal.classList.add('hidden');
  },

  confirmRenameBusiness() {
    if (!this.pendingRenameBizId) return;
    const input = document.getElementById('rename-biz-name-input');
    const newName = input ? input.value.trim() : '';
    if (!newName) {
      window.sound.playError();
      this.showToast('Nama perusahaan tidak boleh kosong!', 'error');
      return;
    }
    const biz = this.state.businesses.find(b => b.instanceId === this.pendingRenameBizId);
    if (!biz) {
      this.closeRenameBizModal();
      return;
    }
    const oldName = biz.name;
    biz.name = newName;
    this.closeRenameBizModal();
    window.sound.playCash();
    this.showToast(`Akta legalitas diperbarui: "${oldName}" resmi berganti nama menjadi "${newName}"!`, 'success');
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(biz.instanceId);
  },

  // ==========================================
  // FITUR: GRUP BISNIS / HOLDING & MERGER
  // ==========================================
  openBusinessGroupModal() {
    const modal = document.getElementById('business-group-modal');
    if (!modal) return;
    const nameInput = document.getElementById('new-group-name-input');
    if (nameInput) nameInput.value = '';
    this.renderBusinessGroupList();
    modal.classList.remove('hidden');
  },

  closeBusinessGroupModal() {
    const modal = document.getElementById('business-group-modal');
    if (modal) modal.classList.add('hidden');
  },

  confirmCreateBusinessGroup() {
    const nameInput = document.getElementById('new-group-name-input');
    const iconSelect = document.getElementById('new-group-icon-select');
    const name = nameInput ? nameInput.value.trim() : '';
    const icon = iconSelect ? iconSelect.value : '🏢';

    if (!name) {
      window.sound.playError();
      this.showToast('Silakan masukkan nama grup bisnis / holding!', 'error');
      return;
    }

    if (!Array.isArray(this.state.businessGroups)) this.state.businessGroups = [];

    const newGroup = {
      id: 'grp_' + Date.now(),
      name: name,
      icon: icon,
      createdAt: Date.now()
    };

    this.state.businessGroups.push(newGroup);
    if (nameInput) nameInput.value = '';
    window.sound.playUpgrade();
    this.showToast(`🎉 Grup Bisnis "${icon} ${name}" resmi berbadan hukum konglomerasi!`, 'success');
    this.saveGame();
    this.renderBusinessGroupList();
    this.renderOwnedBusinesses();
  },

  deleteBusinessGroup(groupId) {
    if (!Array.isArray(this.state.businessGroups)) return;
    const grp = this.state.businessGroups.find(g => g.id === groupId);
    if (!grp) return;

    // Lepaskan anak perusahaan dari grup ini
    this.state.businesses.forEach(b => {
      if (b.groupId === groupId) {
        b.groupId = null;
      }
    });

    this.state.businessGroups = this.state.businessGroups.filter(g => g.id !== groupId);
    if (this.selectedBusinessGroupId === groupId) {
      this.selectedBusinessGroupId = null;
    }

    window.sound.playCash();
    this.showToast(`Grup Bisnis "${grp.name}" telah dibubarkan. Anak perusahaan kini mandiri.`, 'info');
    this.saveGame();
    this.renderBusinessGroupList();
    this.renderOwnedBusinesses();
  },

  renderBusinessGroupList() {
    const container = document.getElementById('business-groups-list');
    if (!container) return;

    if (!Array.isArray(this.state.businessGroups) || this.state.businessGroups.length === 0) {
      container.innerHTML = `
        <div class="p-4 rounded-xl bg-slate-950/50 border border-slate-800 text-center text-slate-500 text-xs">
          Belum ada grup bisnis yang didirikan. Buat grup di atas untuk memulai konglomerasi holding Anda!
        </div>
      `;
      return;
    }

    container.innerHTML = this.state.businessGroups.map(grp => {
      const members = this.state.businesses.filter(b => b.groupId === grp.id);
      const totalRev = members.reduce((sum, b) => sum + this.calculateSingleBusinessRevenue(b), 0);
      const totalVal = members.reduce((sum, b) => sum + this.calculateBusinessValuation(b), 0);
      const uniqueSectors = new Set(members.map(b => b.sectorId)).size;
      const hasSynergy = uniqueSectors >= 2;

      return `
        <div class="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-xl">${grp.icon || '🏢'}</span>
              <div>
                <div class="font-bold text-white text-xs">${grp.name}</div>
                <div class="text-[10px] text-slate-400">${members.length} Anak Perusahaan (${uniqueSectors} Sektor)</div>
              </div>
            </div>
            <div class="flex items-center gap-1.5">
              <button onclick="game.filterByGroup('${grp.id}')" class="btn-press px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 text-[10px] font-bold border border-emerald-500/30">
                Lihat Anggota
              </button>
              <button onclick="game.deleteBusinessGroup('${grp.id}')" class="btn-press px-2 py-1 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-[10px] font-bold border border-rose-500/20" title="Bubarkan Grup">
                Bubarkan
              </button>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2 pt-1 border-t border-slate-900 text-[11px]">
            <div>
              <span class="text-slate-500 text-[10px]">Valuasi Konsolidasi:</span>
              <div class="font-extrabold text-amber-300 font-mono text-xs">${this.formatMoney(totalVal)}</div>
            </div>
            <div>
              <span class="text-slate-500 text-[10px]">Dividen Konsolidasi:</span>
              <div class="font-bold text-emerald-400 text-xs">+${this.formatCompact(totalRev)}/jam</div>
            </div>
          </div>
          ${hasSynergy ? `
            <div class="mt-1 px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center gap-1.5 text-[10px] text-amber-300">
              <span>🌟</span>
              <span><strong>Sinergi Konglomerat Aktif:</strong> Portofolio multi-sektor holding!</span>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  },

  openAssignGroupModal(instanceId) {
    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) return;
    this.pendingAssignGroupBizId = instanceId;
    const modal = document.getElementById('assign-group-modal');
    const nameEl = document.getElementById('assign-group-biz-name');
    if (nameEl) nameEl.innerText = `Atur Induk Holding untuk "${biz.name}"`;

    const container = document.getElementById('assign-group-options');
    if (container) {
      if (!Array.isArray(this.state.businessGroups) || this.state.businessGroups.length === 0) {
        container.innerHTML = `
          <div class="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-center text-slate-400 text-xs space-y-2">
            <div>Belum ada grup bisnis / induk holding.</div>
            <button onclick="game.closeAssignGroupModal(); game.openBusinessGroupModal();" class="btn-press px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">
              + Buat Grup Bisnis Sekarang
            </button>
          </div>
        `;
      } else {
        container.innerHTML = `
          <!-- Opsi Independen -->
          <label class="flex items-center justify-between p-2.5 rounded-xl border ${!biz.groupId ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-800 bg-slate-950'} cursor-pointer hover:border-slate-700 transition">
            <div class="flex items-center gap-2">
              <input type="radio" name="assign_group_radio" value="" ${!biz.groupId ? 'checked' : ''} onchange="game.selectGroupForBusiness(null)" class="text-emerald-500">
              <div>
                <div class="font-bold text-white text-xs">Perusahaan Independen</div>
                <div class="text-[10px] text-slate-400">Berdiri sendiri tanpa naungan holding</div>
              </div>
            </div>
          </label>
        ` + this.state.businessGroups.map(grp => {
          const isSelected = biz.groupId === grp.id;
          const memberCount = this.state.businesses.filter(b => b.groupId === grp.id).length;
          return `
            <label class="flex items-center justify-between p-2.5 rounded-xl border ${isSelected ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-800 bg-slate-950'} cursor-pointer hover:border-slate-700 transition">
              <div class="flex items-center gap-2">
                <input type="radio" name="assign_group_radio" value="${grp.id}" ${isSelected ? 'checked' : ''} onchange="game.selectGroupForBusiness('${grp.id}')" class="text-emerald-500">
                <span class="text-lg">${grp.icon || '🏢'}</span>
                <div>
                  <div class="font-bold text-white text-xs">${grp.name}</div>
                  <div class="text-[10px] text-slate-400">${memberCount} entitas anak perusahaan</div>
                </div>
              </div>
            </label>
          `;
        }).join('');
      }
    }

    if (modal) modal.classList.remove('hidden');
  },

  closeAssignGroupModal() {
    this.pendingAssignGroupBizId = null;
    const modal = document.getElementById('assign-group-modal');
    if (modal) modal.classList.add('hidden');
  },

  selectGroupForBusiness(groupId) {
    if (!this.pendingAssignGroupBizId) return;
    const biz = this.state.businesses.find(b => b.instanceId === this.pendingAssignGroupBizId);
    if (!biz) return;

    biz.groupId = groupId || null;
    this.closeAssignGroupModal();
    window.sound.playUpgrade();
    if (groupId) {
      const grp = this.state.businessGroups.find(g => g.id === groupId);
      this.showToast(`🏢 "${biz.name}" resmi dimerger / digabungkan ke dalam grup "${grp ? grp.name : 'Holding'}"!`, 'success');
    } else {
      this.showToast(`"${biz.name}" kini berstatus sebagai perusahaan independen.`, 'info');
    }
    this.saveGame();
    this.render();
    if (this.businessView === 'detail') this.renderBusinessDetail(biz.instanceId);
  },

  filterByGroup(groupId) {
    this.selectedBusinessGroupId = groupId;
    this.closeBusinessGroupModal();
    this.showOwnedBusinesses();
  },

  clearGroupFilter() {
    this.selectedBusinessGroupId = null;
    this.renderOwnedBusinesses();
  }
});

// --- END js/modules/business.js ---

// --- BEGIN js/modules/invest.js ---
// Business Empire: RichMan - Investment System Module (Stocks, Crypto, Real Estate, Luxury)
Object.assign(GameEngine.prototype, {
  setStockView(view, symbol = null) {
    this.stockView = view;
    if (symbol) this.selectedStockSymbol = symbol;
    if (window.sound) window.sound.playClick();
    const port = document.getElementById('stocks-view-portfolio');
    const mkt = document.getElementById('stocks-view-market');
    const detail = document.getElementById('stocks-view-detail');
    if (port && mkt) {
      port.classList.add('hidden');
      mkt.classList.add('hidden');
      if (detail) detail.classList.add('hidden');

      if (view === 'portfolio') {
        port.classList.remove('hidden');
        this.renderStockList();
      } else if (view === 'market') {
        mkt.classList.remove('hidden');
        this.renderStockList();
      } else if (view === 'detail') {
        if (detail) detail.classList.remove('hidden');
        this.renderStockDetail(this.selectedStockSymbol);
      }
    }
  },

  setCryptoView(view, symbol = null) {
    this.cryptoView = view;
    if (symbol) this.selectedCryptoSymbol = symbol;
    if (window.sound) window.sound.playClick();
    const port = document.getElementById('crypto-view-portfolio');
    const mkt = document.getElementById('crypto-view-market');
    const detail = document.getElementById('crypto-view-detail');
    if (port && mkt) {
      port.classList.add('hidden');
      mkt.classList.add('hidden');
      if (detail) detail.classList.add('hidden');

      if (view === 'portfolio') {
        port.classList.remove('hidden');
        this.renderCryptoList();
      } else if (view === 'market') {
        mkt.classList.remove('hidden');
        this.renderCryptoList();
      } else if (view === 'detail') {
        if (detail) detail.classList.remove('hidden');
        this.renderCryptoDetail(this.selectedCryptoSymbol);
      }
    }
  },

  openStockDetail(symbol) {
    this.previousStockView = (this.stockView === 'detail' ? 'portfolio' : (this.stockView || 'portfolio'));
    const userHold = this.state.stocks[symbol] || { shares: 0 };
    this.stockTradeMode = userHold.shares > 0 ? 'sell' : 'buy';
    this.setStockView('detail', symbol);
  },

  closeStockDetail() {
    this.setStockView(this.previousStockView || 'portfolio');
  },

  openCryptoDetail(symbol) {
    this.previousCryptoView = (this.cryptoView === 'detail' ? 'portfolio' : (this.cryptoView || 'portfolio'));
    const userHold = this.state.crypto[symbol] || { amount: 0 };
    this.cryptoTradeMode = userHold.amount > 0.00001 ? 'sell' : 'buy';
    this.setCryptoView('detail', symbol);
  },

  closeCryptoDetail() {
    this.setCryptoView(this.previousCryptoView || 'portfolio');
  },

  setStockTradeMode(mode) {
    this.stockTradeMode = mode;
    if (window.sound) window.sound.playClick();
    if (this.selectedStockSymbol) {
      this.renderStockDetail(this.selectedStockSymbol);
    }
  },

  setCryptoTradeMode(mode) {
    this.cryptoTradeMode = mode;
    if (window.sound) window.sound.playClick();
    if (this.selectedCryptoSymbol) {
      this.renderCryptoDetail(this.selectedCryptoSymbol);
    }
  },

  generateAssetDetailChartSvg(history, strokeColor = '#3b82f6', gradId = 'chart-grad') {
    if (!history || history.length === 0) return null;
    const cleanHist = history.length === 1 ? [history[0], history[0]] : history;
    const minVal = Math.min(...cleanHist);
    const maxVal = Math.max(...cleanHist);
    const range = (maxVal - minVal) || 1;

    const svgWidth = 320;
    const svgHeight = 150;
    const padTop = 14;
    const padBottom = 14;
    const chartH = svgHeight - padTop - padBottom;

    const points = cleanHist.map((val, idx) => {
      const x = (idx / (cleanHist.length - 1)) * svgWidth;
      const y = padTop + (1 - (val - minVal) / range) * chartH;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), val };
    });

    const pathLine = 'M ' + points.map(p => `${p.x},${p.y}`).join(' L ');
    const pathArea = `M 0,${svgHeight} L ` + points.map(p => `${p.x},${p.y}`).join(' L ') + ` L ${svgWidth},${svgHeight} Z`;
    const lastPoint = points[points.length - 1];

    const yLabels = [
      maxVal,
      maxVal - range * 0.33,
      minVal + range * 0.33,
      minVal
    ];

    const now = new Date();
    const xLabels = [];
    for (let i = 4; i >= 0; i--) {
      const t = new Date(now.getTime() - i * 6 * 60 * 1000);
      const hh = String(t.getHours()).padStart(2, '0');
      const mm = String(t.getMinutes()).padStart(2, '0');
      xLabels.push(`${hh}:${mm}`);
    }

    return {
      svgWidth,
      svgHeight,
      pathLine,
      pathArea,
      lastPoint,
      yLabels,
      xLabels
    };
  },

  getStockTotalShares(symbol) {
    const stock = STOCKS_CATALOG.find(x => x.symbol === symbol);
    if (!stock) return 0;
    return stock.totalShares || (Math.round((stock.basePrice * 100000000) / 10000) + 100000000);
  },

  getCryptoTotalSupply(symbol) {
    const coin = CRYPTO_CATALOG.find(x => x.symbol === symbol);
    if (!coin) return 0;
    return coin.totalSupply || 100000000;
  },

  renderStockDetail(symbol) {
    const container = document.getElementById('stocks-view-detail');
    if (!container) return;

    const stock = STOCKS_CATALOG.find(x => x.symbol === symbol);
    if (!stock) return;

    this.selectedStockSymbol = symbol;
    const price = this.stockPrices[symbol] || stock.basePrice;
    const history = this.stockHistories[symbol] || [stock.basePrice];
    const userHold = this.state.stocks[symbol] || { shares: 0, totalCost: 0 };
    const holdValue = userHold.shares * price;
    const pnl = holdValue - userHold.totalCost;
    const pnlPercent = userHold.totalCost > 0 ? (pnl / userHold.totalCost) * 100 : 0;
    const totalShares = this.getStockTotalShares(symbol);
    const ownershipPercent = totalShares > 0 ? Math.min(100, (userHold.shares / totalShares) * 100) : 0;
    const isModeSell = this.stockTradeMode === 'sell';

    const chartData = this.generateAssetDetailChartSvg(history, '#3b82f6', 'stock-chart-grad');

    let html = `
      <!-- Top Bar: Back Button & Header -->
      <div class="flex items-center justify-between mb-1">
        <button onclick="game.closeStockDetail()" class="btn-press p-2 -ml-1 rounded-2xl bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 text-base flex items-center justify-center font-bold gap-1 shadow-sm">
          <span>← Kembali</span>
        </button>
        <div class="text-[11px] font-mono text-slate-400">Bursa Efek Indonesia</div>
      </div>

      <!-- Company Logo & Name Header (Sesuai Screenshot Saham) -->
      <div class="flex flex-col items-center justify-center py-2 mb-1">
        <div class="w-16 h-16 rounded-full bg-gradient-to-br from-red-600/20 to-red-900/40 border-2 border-red-500/50 text-red-400 flex items-center justify-center text-3xl font-black shadow-xl mb-2">
          ${stock.icon || '🏛️'}
        </div>
        <h2 class="text-xl font-black text-white text-center tracking-tight">${stock.name}</h2>
        <div class="flex items-center gap-1.5 mt-0.5">
          <span class="px-2 py-0.5 rounded-md bg-slate-800 text-blue-400 font-mono font-bold text-xs">${stock.symbol}</span>
          <span class="text-xs text-slate-400 font-medium">• ${stock.category}</span>
        </div>
      </div>

      <!-- Real-Time Price Chart (Area Chart + Gradient Fill + Gridlines Sesuai Gambar) -->
      ${chartData ? `
        <div class="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800/90 shadow-lg my-2">
          <div class="relative flex">
            <!-- Y-Axis Labels -->
            <div class="w-16 shrink-0 flex flex-col justify-between text-[10px] font-mono text-slate-400 pr-2 border-r border-slate-800/60 select-none py-1">
              ${chartData.yLabels.map(y => `<span class="truncate">${this.formatCompact(y)}</span>`).join('')}
            </div>

            <!-- SVG Chart Canvas -->
            <div class="flex-1 relative overflow-hidden pl-1.5" style="height: 145px;">
              <!-- Horizontal Gridlines -->
              <div class="absolute inset-0 flex flex-col justify-between pointer-events-none py-1">
                <div class="w-full border-b border-slate-800/50"></div>
                <div class="w-full border-b border-slate-800/50"></div>
                <div class="w-full border-b border-slate-800/50"></div>
                <div class="w-full border-b border-slate-800/50"></div>
              </div>

              <svg viewBox="0 0 ${chartData.svgWidth} ${chartData.svgHeight}" preserveAspectRatio="none" class="w-full h-full relative z-10 overflow-visible">
                <defs>
                  <linearGradient id="stock-chart-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.35" />
                    <stop offset="100%" stop-color="#3b82f6" stop-opacity="0.0" />
                  </linearGradient>
                </defs>
                <path d="${chartData.pathArea}" fill="url(#stock-chart-grad)" />
                <path d="${chartData.pathLine}" fill="none" stroke="#3b82f6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
                <circle cx="${chartData.lastPoint.x}" cy="${chartData.lastPoint.y}" r="4.5" fill="#60a5fa" class="drop-shadow-md" />
                <circle cx="${chartData.lastPoint.x}" cy="${chartData.lastPoint.y}" r="8" fill="#3b82f6" opacity="0.3" class="animate-ping" />
              </svg>
            </div>
          </div>

          <!-- X-Axis Timestamps (Sesuai Gambar: 23:49 00:13 00:38 01:02 01:27) -->
          <div class="flex items-center justify-between text-[10px] font-mono text-slate-400 pl-16 pt-2 border-t border-slate-800/60 mt-1 select-none">
            ${chartData.xLabels.map(t => `<span>${t}</span>`).join('')}
          </div>
        </div>
      ` : ''}

      <!-- Action Buttons: [ Sell ] and [ Buy more ] (Sesuai Screenshot) -->
      <div class="grid grid-cols-2 gap-3 my-3">
        <button onclick="game.setStockTradeMode('sell')" class="btn-press py-3 rounded-2xl ${isModeSell ? 'bg-blue-600 text-white font-black shadow-lg shadow-blue-600/30 ring-2 ring-blue-400' : 'bg-slate-800/90 text-slate-300 hover:text-white font-bold border border-slate-700/80'} text-sm transition text-center flex items-center justify-center gap-1.5">
          <span>Sell</span>
        </button>
        <button onclick="game.setStockTradeMode('buy')" class="btn-press py-3 rounded-2xl ${!isModeSell ? 'bg-blue-600 text-white font-black shadow-lg shadow-blue-600/30 ring-2 ring-blue-400' : 'bg-slate-800/90 text-slate-300 hover:text-white font-bold border border-slate-700/80'} text-sm transition text-center flex items-center justify-center gap-1.5">
          <span>Buy more</span>
        </button>
      </div>

      <!-- Trade Execution Form -->
      <div class="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800/90 mb-4 space-y-3">
        <div class="flex items-center justify-between text-xs">
          <span class="text-slate-400 font-semibold">${isModeSell ? 'Portofolio Saham Dimiliki:' : 'Saldo Kas Tunai Tersedia:'}</span>
          <span class="font-black ${isModeSell ? 'text-blue-400' : 'text-emerald-400'} font-mono">
            ${isModeSell ? userHold.shares.toLocaleString() + ' Lembar' : this.formatMoney(this.state.cash)}
          </span>
        </div>

        <!-- Quick Percent Chips -->
        <div class="grid grid-cols-4 gap-1.5 text-xs font-bold">
          <button onclick="game.setStockDetailPercent(0.1)" class="btn-press py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700">10%</button>
          <button onclick="game.setStockDetailPercent(0.25)" class="btn-press py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700">25%</button>
          <button onclick="game.setStockDetailPercent(0.5)" class="btn-press py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700">50%</button>
          <button onclick="game.setStockDetailPercent(1.0)" class="btn-press py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 font-black">Max</button>
        </div>

        <!-- Input Shares -->
        <div class="relative">
          <input id="stock-detail-shares-input" type="number" min="1" placeholder="Masukkan jumlah lembar..." oninput="game.onStockDetailAmountChange(this.value)" class="w-full py-2.5 px-3 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono font-bold text-sm focus:border-blue-500 focus:outline-none">
          <span class="absolute right-3 top-2.5 text-xs text-slate-400 font-semibold pointer-events-none">Lembar</span>
        </div>

        <div id="stock-detail-trade-preview" class="text-xs font-semibold text-slate-300 flex items-center justify-between pt-1 border-t border-slate-800/60">
          <span>Estimasi Nilai:</span>
          <span id="stock-detail-preview-value" class="font-mono font-bold text-white">Rp 0</span>
        </div>

        <button onclick="game.executeStockDetailTrade()" class="btn-press w-full py-3 rounded-xl ${isModeSell ? 'bg-rose-600 hover:bg-rose-500 text-white' : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'} font-black text-sm shadow-md transition flex items-center justify-center gap-1.5">
          <span>${isModeSell ? 'Konfirmasi Penjualan Saham' : 'Konfirmasi Pembelian Saham'}</span>
        </button>
      </div>

      <!-- Details Section (Sesuai Gambar: Total cost, Share in the company, Dividend yield & Share price) -->
      <div class="space-y-3.5 pt-2 border-t border-slate-800">
        <h4 class="text-base font-black text-white">Details</h4>

        <!-- Total cost -->
        <div>
          <div class="text-xs text-slate-400 font-semibold">Total cost</div>
          <div class="text-2xl font-black text-white font-mono mt-0.5 tracking-tight">${this.formatMoney(holdValue)}</div>
          <div class="text-xs font-bold ${pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'} mt-0.5 flex items-center gap-1">
            <span>${pnl >= 0 ? '+' : ''}${this.formatMoney(pnl)} (${pnlPercent >= 0 ? '+' : ''}${pnlPercent.toFixed(2)}%)</span>
          </div>
        </div>

        <!-- Share in the company -->
        <div>
          <div class="text-xs text-slate-400 font-semibold mb-1.5">Share in the company</div>
          <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden mb-1.5">
            <div class="h-full bg-emerald-400 transition-all rounded-full" style="width: ${Math.min(100, Math.max(userHold.shares > 0 ? 1 : 0, ownershipPercent))}%;"></div>
          </div>
          <div class="flex items-center justify-between text-xs font-mono">
            <span class="font-bold text-slate-200">${ownershipPercent.toFixed(2)} %</span>
            <span class="text-slate-400">${totalShares.toLocaleString()} pcs.</span>
          </div>
        </div>

        <!-- 2 Bottom Cards: Dividend Yield & Share Price -->
        <div class="grid grid-cols-2 gap-2.5 pt-1">
          <div class="p-3 rounded-2xl bg-slate-900 border border-slate-800/90 shadow-sm">
            <div class="text-base font-black text-white font-mono">${(stock.dividendYieldHourly * 100).toFixed(2)} %</div>
            <div class="text-[10px] text-slate-400 mt-1">Dividend yield in the period*</div>
          </div>
          <div class="p-3 rounded-2xl bg-slate-900 border border-slate-800/90 shadow-sm">
            <div class="text-base font-black text-white font-mono">${this.formatMoney(price)}</div>
            <div class="text-[10px] text-slate-400 mt-1">Share price</div>
          </div>
        </div>
      </div>
    `;

    container.innerHTML = html;
  },

  onStockDetailAmountChange(val) {
    const shares = parseInt(val) || 0;
    const price = this.stockPrices[this.selectedStockSymbol] || 0;
    const total = shares * price;
    const el = document.getElementById('stock-detail-preview-value');
    if (el) {
      el.innerText = this.formatMoney(total);
    }
  },

  setStockDetailPercent(pct) {
    const symbol = this.selectedStockSymbol;
    if (!symbol) return;
    const price = this.stockPrices[symbol] || 1;
    const isModeSell = this.stockTradeMode === 'sell';
    let shares = 0;

    if (isModeSell) {
      const userHold = this.state.stocks[symbol] || { shares: 0 };
      shares = Math.floor(userHold.shares * pct);
    } else {
      const totalShares = this.getStockTotalShares(symbol);
      const userHold = this.state.stocks[symbol] || { shares: 0 };
      const remainingShares = Math.max(0, totalShares - userHold.shares);
      const maxCash = this.state.cash * pct;
      shares = Math.min(remainingShares, Math.floor(maxCash / price));
    }

    const input = document.getElementById('stock-detail-shares-input');
    if (input) {
      input.value = shares > 0 ? shares : '';
      this.onStockDetailAmountChange(input.value);
    }
  },

  executeStockDetailTrade() {
    const symbol = this.selectedStockSymbol;
    if (!symbol) return;
    const input = document.getElementById('stock-detail-shares-input');
    const shares = parseInt(input ? input.value : 0) || 0;
    if (shares <= 0) {
      this.showToast('Masukkan jumlah lembar saham yang valid!', 'error');
      return;
    }

    if (this.stockTradeMode === 'sell') {
      this.sellStock(symbol, shares);
    } else {
      this.buyStock(symbol, shares);
    }

    // Refresh detail screen
    this.renderStockDetail(symbol);
  },

  renderCryptoDetail(symbol) {
    const container = document.getElementById('crypto-view-detail');
    if (!container) return;

    const coin = CRYPTO_CATALOG.find(x => x.symbol === symbol);
    if (!coin) return;

    this.selectedCryptoSymbol = symbol;
    const price = this.cryptoPrices[symbol] || coin.basePrice;
    const history = this.cryptoHistories[symbol] || [coin.basePrice];
    const userHold = this.state.crypto[symbol] || { amount: 0, totalCost: 0 };
    const holdValue = userHold.amount * price;
    const pnl = holdValue - userHold.totalCost;
    const pnlPercent = userHold.totalCost > 0 ? (pnl / userHold.totalCost) * 100 : 0;
    const totalSupply = this.getCryptoTotalSupply(symbol);
    const supplyPercent = totalSupply > 0 ? Math.min(100, (userHold.amount / totalSupply) * 100) : 0;
    const isModeSell = this.cryptoTradeMode === 'sell';

    const chartData = this.generateAssetDetailChartSvg(history, '#3b82f6', 'crypto-chart-grad');

    let html = `
      <!-- Top Bar: Back Button -->
      <div class="flex items-center justify-between mb-1">
        <button onclick="game.closeCryptoDetail()" class="btn-press p-2 -ml-1 rounded-2xl bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 text-base flex items-center justify-center font-bold gap-1 shadow-sm">
          <span>← Kembali</span>
        </button>
        <div class="text-[11px] font-mono text-slate-400">Pasar Kripto Global</div>
      </div>

      <!-- Coin Logo, Owned Amount & Pill (Sesuai Screenshot Kripto) -->
      <div class="flex flex-col items-center justify-center py-2 mb-1">
        <div class="w-16 h-16 rounded-full shadow-2xl mb-2 overflow-hidden flex items-center justify-center bg-slate-900 border border-amber-500/30">
          <img src="${coin.logo || 'images/crypto_bitcoin.svg'}" alt="${coin.name}" class="w-full h-full object-contain">
        </div>
        <h2 class="text-xl sm:text-2xl font-black text-white text-center font-mono tracking-tight">
          ${userHold.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ${coin.symbol}
        </h2>

        <!-- Pill Box: Total Value & Gain Indicator (Sesuai Gambar) -->
        <div class="mt-2.5 px-4 py-2 rounded-2xl bg-slate-900/90 border border-slate-800/90 text-center shadow-md">
          <div class="text-base font-black text-white font-mono">${this.formatMoney(holdValue)}</div>
          <div class="text-xs font-bold ${pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'} mt-0.5 flex items-center justify-center gap-1">
            <span>${pnl >= 0 ? '▲' : '▼'} ${pnl >= 0 ? '+' : ''}${this.formatMoney(pnl)} (${pnlPercent >= 0 ? '+' : ''}${pnlPercent.toFixed(2)} %)</span>
          </div>
        </div>
      </div>

      <!-- Real-Time Price Chart (Area Chart + Gradient Fill + Gridlines Sesuai Gambar) -->
      ${chartData ? `
        <div class="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800/90 shadow-lg my-2">
          <div class="relative flex">
            <!-- Y-Axis Labels -->
            <div class="w-16 shrink-0 flex flex-col justify-between text-[10px] font-mono text-slate-400 pr-2 border-r border-slate-800/60 select-none py-1">
              ${chartData.yLabels.map(y => `<span class="truncate">${this.formatCompact(y)}</span>`).join('')}
            </div>

            <!-- SVG Chart Canvas -->
            <div class="flex-1 relative overflow-hidden pl-1.5" style="height: 145px;">
              <!-- Horizontal Gridlines -->
              <div class="absolute inset-0 flex flex-col justify-between pointer-events-none py-1">
                <div class="w-full border-b border-slate-800/50"></div>
                <div class="w-full border-b border-slate-800/50"></div>
                <div class="w-full border-b border-slate-800/50"></div>
                <div class="w-full border-b border-slate-800/50"></div>
              </div>

              <svg viewBox="0 0 ${chartData.svgWidth} ${chartData.svgHeight}" preserveAspectRatio="none" class="w-full h-full relative z-10 overflow-visible">
                <defs>
                  <linearGradient id="crypto-chart-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.35" />
                    <stop offset="100%" stop-color="#3b82f6" stop-opacity="0.0" />
                  </linearGradient>
                </defs>
                <path d="${chartData.pathArea}" fill="url(#crypto-chart-grad)" />
                <path d="${chartData.pathLine}" fill="none" stroke="#3b82f6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
                <circle cx="${chartData.lastPoint.x}" cy="${chartData.lastPoint.y}" r="4.5" fill="#60a5fa" class="drop-shadow-md" />
                <circle cx="${chartData.lastPoint.x}" cy="${chartData.lastPoint.y}" r="8" fill="#3b82f6" opacity="0.3" class="animate-ping" />
              </svg>
            </div>
          </div>

          <!-- X-Axis Timestamps (Sesuai Gambar: 23:49 00:13 00:38 01:02 01:27) -->
          <div class="flex items-center justify-between text-[10px] font-mono text-slate-400 pl-16 pt-2 border-t border-slate-800/60 mt-1 select-none">
            ${chartData.xLabels.map(t => `<span>${t}</span>`).join('')}
          </div>
        </div>
      ` : ''}

      <!-- Action Buttons: [ Sell ] and [ Buy more ] (Sesuai Screenshot) -->
      <div class="grid grid-cols-2 gap-3 my-3">
        <button onclick="game.setCryptoTradeMode('sell')" class="btn-press py-3 rounded-2xl ${isModeSell ? 'bg-blue-600 text-white font-black shadow-lg shadow-blue-600/30 ring-2 ring-blue-400' : 'bg-slate-800/90 text-slate-300 hover:text-white font-bold border border-slate-700/80'} text-sm transition text-center flex items-center justify-center gap-1.5">
          <span>Sell</span>
        </button>
        <button onclick="game.setCryptoTradeMode('buy')" class="btn-press py-3 rounded-2xl ${!isModeSell ? 'bg-blue-600 text-white font-black shadow-lg shadow-blue-600/30 ring-2 ring-blue-400' : 'bg-slate-800/90 text-slate-300 hover:text-white font-bold border border-slate-700/80'} text-sm transition text-center flex items-center justify-center gap-1.5">
          <span>Buy more</span>
        </button>
      </div>

      <!-- Trade Execution Form -->
      <div class="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800/90 mb-4 space-y-3">
        <div class="flex items-center justify-between text-xs">
          <span class="text-slate-400 font-semibold">${isModeSell ? 'Dompet Kripto Dimiliki:' : 'Saldo Kas Tunai Tersedia:'}</span>
          <span class="font-black ${isModeSell ? 'text-amber-400' : 'text-emerald-400'} font-mono">
            ${isModeSell ? userHold.amount.toFixed(4) + ' ' + coin.symbol : this.formatMoney(this.state.cash)}
          </span>
        </div>

        <!-- Quick Percent Chips -->
        <div class="grid grid-cols-4 gap-1.5 text-xs font-bold">
          <button onclick="game.setCryptoDetailPercent(0.1)" class="btn-press py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700">10%</button>
          <button onclick="game.setCryptoDetailPercent(0.25)" class="btn-press py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700">25%</button>
          <button onclick="game.setCryptoDetailPercent(0.5)" class="btn-press py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700">50%</button>
          <button onclick="game.setCryptoDetailPercent(1.0)" class="btn-press py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 font-black">Max</button>
        </div>

        <!-- Input Amount -->
        <div class="relative">
          <input id="crypto-detail-amount-input" type="number" step="any" min="0" placeholder="Masukkan jumlah koin..." oninput="game.onCryptoDetailAmountChange(this.value)" class="w-full py-2.5 px-3 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono font-bold text-sm focus:border-amber-400 focus:outline-none">
          <span class="absolute right-3 top-2.5 text-xs text-amber-400 font-mono font-bold pointer-events-none">${coin.symbol}</span>
        </div>

        <div id="crypto-detail-trade-preview" class="text-xs font-semibold text-slate-300 flex items-center justify-between pt-1 border-t border-slate-800/60">
          <span>Estimasi Nilai:</span>
          <span id="crypto-detail-preview-value" class="font-mono font-bold text-white">Rp 0</span>
        </div>

        <button onclick="game.executeCryptoDetailTrade()" class="btn-press w-full py-3 rounded-xl ${isModeSell ? 'bg-rose-600 hover:bg-rose-500 text-white' : 'bg-amber-400 hover:bg-amber-300 text-slate-950'} font-black text-sm shadow-md transition flex items-center justify-center gap-1.5">
          <span>${isModeSell ? 'Konfirmasi Penjualan Kripto' : 'Konfirmasi Pembelian Kripto'}</span>
        </button>
      </div>

      <!-- Details Section (Sesuai Gambar: Details & Current price of cryptocurrency) -->
      <div class="space-y-3.5 pt-2 border-t border-slate-800">
        <h4 class="text-base font-black text-white">Details</h4>

        <div>
          <div class="text-xs text-slate-400 font-semibold">Current price of cryptocurrency</div>
          <div class="text-2xl font-black text-white font-mono mt-0.5 tracking-tight">${this.formatMoney(price)}</div>
          <div class="text-[11px] text-slate-400 font-mono mt-0.5">Volatilitas Pasar: ${(coin.volatility * 100).toFixed(1)}%</div>
        </div>

        <!-- Supply Ownership Cap -->
        <div>
          <div class="text-xs text-slate-400 font-semibold mb-1.5">Kepemilikan dari Total Suplai</div>
          <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden mb-1.5">
            <div class="h-full bg-amber-400 transition-all rounded-full" style="width: ${Math.min(100, Math.max(userHold.amount > 0 ? 1 : 0, supplyPercent))}%;"></div>
          </div>
          <div class="flex items-center justify-between text-xs font-mono">
            <span class="font-bold text-slate-200">${supplyPercent.toFixed(4)} %</span>
            <span class="text-slate-400">${totalSupply.toLocaleString()} ${coin.symbol}</span>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2.5 pt-1">
          <div class="p-3 rounded-2xl bg-slate-900 border border-slate-800/90 shadow-sm">
            <div class="text-sm font-black text-emerald-400 font-mono">${this.formatMoney(Math.max(...history))}</div>
            <div class="text-[10px] text-slate-400 mt-1">24h Tertinggi</div>
          </div>
          <div class="p-3 rounded-2xl bg-slate-900 border border-slate-800/90 shadow-sm">
            <div class="text-sm font-black text-rose-400 font-mono">${this.formatMoney(Math.min(...history))}</div>
            <div class="text-[10px] text-slate-400 mt-1">24h Terendah</div>
          </div>
        </div>
      </div>
    `;

    container.innerHTML = html;
  },

  onCryptoDetailAmountChange(val) {
    const amount = parseFloat(val) || 0;
    const price = this.cryptoPrices[this.selectedCryptoSymbol] || 0;
    const total = Math.round(amount * price);
    const el = document.getElementById('crypto-detail-preview-value');
    if (el) {
      el.innerText = this.formatMoney(total);
    }
  },

  setCryptoDetailPercent(pct) {
    const symbol = this.selectedCryptoSymbol;
    if (!symbol) return;
    const price = this.cryptoPrices[symbol] || 1;
    const isModeSell = this.cryptoTradeMode === 'sell';
    let amount = 0;

    if (isModeSell) {
      const userHold = this.state.crypto[symbol] || { amount: 0 };
      amount = userHold.amount * pct;
    } else {
      const totalSupply = this.getCryptoTotalSupply(symbol);
      const userHold = this.state.crypto[symbol] || { amount: 0 };
      const remainingSupply = Math.max(0, totalSupply - userHold.amount);
      const maxCash = this.state.cash * pct;
      amount = Math.min(remainingSupply, maxCash / price);
    }

    const input = document.getElementById('crypto-detail-amount-input');
    if (input) {
      if (amount <= 0) {
        input.value = '';
      } else if (amount < 0.0001) {
        input.value = amount.toFixed(8);
      } else if (amount < 1) {
        input.value = amount.toFixed(6);
      } else {
        input.value = amount.toFixed(4);
      }
      this.onCryptoDetailAmountChange(input.value);
    }
  },

  executeCryptoDetailTrade() {
    const symbol = this.selectedCryptoSymbol;
    if (!symbol) return;
    const input = document.getElementById('crypto-detail-amount-input');
    const amount = parseFloat(input ? input.value : 0) || 0;
    if (amount <= 0) {
      this.showToast('Masukkan jumlah koin yang valid!', 'error');
      return;
    }

    if (this.cryptoTradeMode === 'sell') {
      const userHold = this.state.crypto[symbol] || { amount: 0 };
      const sellRatio = Math.min(1.0, amount / (userHold.amount || 1));
      this.sellCrypto(symbol, sellRatio);
    } else {
      const price = this.cryptoPrices[symbol] || 0;
      if (price <= 0) return;
      let spendCash = Math.round(amount * price);
      if (spendCash > this.state.cash && (spendCash - this.state.cash) <= Math.max(1000, price * 0.0001)) {
        spendCash = Math.floor(this.state.cash);
      }
      this.buyCrypto(symbol, spendCash);
    }

    // Refresh detail screen
    this.renderCryptoDetail(symbol);
  },

  setPropertyView(view) {
    this.propertyView = view;
    window.sound.playClick();
    const port = document.getElementById('property-view-portfolio');
    const cat = document.getElementById('property-view-catalog');
    if (port && cat) {
      if (view === 'portfolio') {
        port.classList.remove('hidden');
        port.classList.remove('view-transition');
        void port.offsetWidth;
        port.classList.add('view-transition');
        cat.classList.add('hidden');
      } else {
        port.classList.add('hidden');
        cat.classList.remove('hidden');
        cat.classList.remove('view-transition');
        void cat.offsetWidth;
        cat.classList.add('view-transition');
      }
    }
    this.renderRealEstate();
  },

  setLuxuryView(view) {
    this.luxuryView = view;
    window.sound.playClick();
    const owned = document.getElementById('luxury-view-owned');
    const cat = document.getElementById('luxury-view-catalog');
    if (owned && cat) {
      if (view === 'owned') {
        owned.classList.remove('hidden');
        owned.classList.remove('view-transition');
        void owned.offsetWidth;
        owned.classList.add('view-transition');
        cat.classList.add('hidden');
      } else {
        owned.classList.add('hidden');
        cat.classList.remove('hidden');
        cat.classList.remove('view-transition');
        void cat.offsetWidth;
        cat.classList.add('view-transition');
      }
    }
    this.renderLuxury();
  },

  switchInvestSubTab(subTab) {
    this.investSubTab = subTab;
    window.sound.playClick();

    ['stocks', 'crypto', 'commodity', 'property'].forEach(tab => {
      const btn = document.getElementById(`invest-sub-btn-${tab}`);
      const sec = document.getElementById(`invest-${tab}-sec`);
      if (btn) {
        if (tab === subTab) {
          btn.className = 'flex-1 py-1.5 rounded-lg bg-slate-800 text-white font-bold text-xs shadow transition';
        } else {
          btn.className = 'flex-1 py-1.5 rounded-lg text-slate-400 hover:text-white font-semibold text-xs transition';
        }
      }
      if (sec) {
        if (tab === subTab) {
          sec.classList.remove('hidden');
        } else {
          sec.classList.add('hidden');
        }
      }
    });

    this.renderInvestments();
  },

  setRealEstateFilter(filter) {
    this.realEstateFilter = filter;
    window.sound.playClick();
    this.renderRealEstate();
  },

  setLuxuryFilter(filter) {
    this.luxuryFilter = filter;
    window.sound.playClick();
    this.renderLuxury();
  },

  getPropertyData(id) {
    let p = this.state.properties[id];
    if (!p) {
      this.state.properties[id] = { count: 0, furnished: false, internet: false, condition: 100 };
      return this.state.properties[id];
    }
    if (typeof p === 'number') {
      this.state.properties[id] = { count: p, furnished: false, internet: false, condition: 100 };
      return this.state.properties[id];
    }
    if (p.condition === undefined) p.condition = 100;
    if (p.furnished === undefined) p.furnished = false;
    if (p.internet === undefined) p.internet = false;
    if (p.count === undefined) p.count = 0;
    return p;
  },

  buyProperty(id) {
    const prop = REAL_ESTATE_CATALOG.find(x => x.id === id);
    if (!prop) return;

    const pData = this.getPropertyData(id);
    if (pData.count >= 1) {
      window.sound.playClick();
      this.showToast(`Properti ${prop.name} sudah Anda miliki! Setiap unit properti bersifat eksklusif (1 unit per aset).`, 'warning');
      return;
    }

    if (this.state.cash < prop.price) {
      window.sound.playError();
      this.showToast('Uang tunai tidak cukup untuk membeli properti ini!', 'error');
      return;
    }

    this.state.cash -= prop.price;
    pData.count = 1;
    pData.condition = 100;
    pData.furnished = false;
    pData.internet = false;
    window.sound.playUpgrade();
    this.showToast(`Selamat! Anda resmi memiliki ${prop.name}! Properti telah dipindahkan ke portofolio Anda.`, 'success');
    this.saveGame();
    this.render();
  },

  buyPropertyFurniture(id) {
    const prop = REAL_ESTATE_CATALOG.find(x => x.id === id);
    const pData = this.getPropertyData(id);
    if (!prop || pData.count <= 0) return;

    if (pData.furnished) {
      this.showToast('Tempat tidur dan perabot furnitur sudah terpasang lengkap!', 'info');
      return;
    }

    const totalCost = prop.furnitureCost * pData.count;
    if (this.state.cash < totalCost) {
      window.sound.playError();
      this.showToast(`Uang tidak cukup untuk pembelian perabot & kasur! Butuh ${this.formatCompact(totalCost)}`, 'error');
      return;
    }

    this.state.cash -= totalCost;
    pData.furnished = true;
    window.sound.playUpgrade();
    this.showToast(`Tempat tidur & furnitur lengkap dipasang di unit ${prop.name}! (+25% Pendapatan Sewa)`, 'success');
    this.saveGame();
    this.render();
  },

  buyPropertyInternet(id) {
    const prop = REAL_ESTATE_CATALOG.find(x => x.id === id);
    const pData = this.getPropertyData(id);
    if (!prop || pData.count <= 0) return;

    if (pData.internet) {
      this.showToast('Jaringan WiFi internet cepat sudah terpasang!', 'info');
      return;
    }

    const totalCost = prop.internetCost * pData.count;
    if (this.state.cash < totalCost) {
      window.sound.playError();
      this.showToast(`Uang tidak cukup untuk pasang internet! Butuh ${this.formatCompact(totalCost)}`, 'error');
      return;
    }

    this.state.cash -= totalCost;
    pData.internet = true;
    window.sound.playUpgrade();
    this.showToast(`Pemasangan internet cepat fiber optik selesai di unit ${prop.name}! (+15% Pendapatan Sewa)`, 'success');
    this.saveGame();
    this.render();
  },

  serviceProperty(id) {
    const prop = REAL_ESTATE_CATALOG.find(x => x.id === id);
    const pData = this.getPropertyData(id);
    if (!prop || pData.count <= 0) return;

    if (pData.condition >= 100) {
      this.showToast('Kondisi properti masih prima 100%, belum butuh servis perbaikan.', 'info');
      return;
    }

    const serviceCost = Math.round(prop.price * 0.03 * pData.count * ((100 - pData.condition) / 100)) + 500000;
    if (this.state.cash < serviceCost) {
      window.sound.playError();
      this.showToast(`Uang tidak cukup untuk biaya perbaikan! Butuh ${this.formatCompact(serviceCost)}`, 'error');
      return;
    }

    this.state.cash -= serviceCost;
    pData.condition = 100;
    window.sound.playUpgrade();
    this.showToast(`Servis dan perbaikan selesai! Kondisi ${prop.name} kembali 100% prima.`, 'success');
    this.saveGame();
    this.render();
  },

  sellProperty(id) {
    const prop = REAL_ESTATE_CATALOG.find(x => x.id === id);
    const pData = this.getPropertyData(id);
    if (!prop || pData.count <= 0) return;

    const sellPrice = Math.round(prop.price * 0.9);
    pData.count -= 1;
    if (pData.count === 0) {
      pData.furnished = false;
      pData.internet = false;
      pData.condition = 100;
    }
    this.state.cash += sellPrice;
    window.sound.playCash();
    this.showToast(`1 unit ${prop.name} berhasil dijual seharga ${this.formatCompact(sellPrice)}!`, 'info');
    this.saveGame();
    this.render();
  },

  buyLuxury(id) {
    const lux = LUXURY_CATALOG.find(x => x.id === id);
    if (!lux) return;

    if (this.state.luxury.includes(id)) {
      this.showToast('Barang mewah ini sudah Anda miliki dalam koleksi!', 'info');
      return;
    }

    if (this.state.cash < lux.price) {
      window.sound.playError();
      this.showToast('Uang tunai belum cukup untuk barang bergengsi ini!', 'error');
      return;
    }

    this.state.cash -= lux.price;
    this.state.luxury.push(id);
    window.sound.playUpgrade();
    this.showToast(`Koleksi Baru! ${lux.name} telah masuk ke garasi/koleksi Anda!`, 'success');
    this.saveGame();
    this.render();
  },

  sellLuxury(id) {
    const idx = (this.state.luxury || []).indexOf(id);
    if (idx === -1) return;
    const lux = LUXURY_CATALOG.find(x => x.id === id);
    if (!lux) return;

    const sellPrice = Math.round(lux.price * 0.75);
    this.state.luxury.splice(idx, 1);
    this.state.cash += sellPrice;
    window.sound.playCash();
    this.showToast(`Berhasil menjual ${lux.name} seharga ${this.formatCompact(sellPrice)}!`, 'info');
    this.saveGame();
    this.render();
  },

  upgradeResidence() {
    const curLevel = this.state.residenceLevel || 0;
    if (typeof RESIDENCE_TIERS === 'undefined') return;
    if (curLevel >= RESIDENCE_TIERS.length) {
      this.showToast('Tempat tinggal Anda sudah mencapai level tertinggi!', 'info');
      return;
    }
    const nextTier = RESIDENCE_TIERS[curLevel];
    if (this.state.cash < nextTier.price) {
      window.sound.playError();
      const actionText = curLevel === 0 ? 'membeli' : 'upgrade ke';
      this.showToast(`Uang tunai belum cukup untuk ${actionText} ${nextTier.name}! Butuh ${this.formatMoney(nextTier.price)}`, 'error');
      return;
    }

    this.state.cash -= nextTier.price;
    this.state.residenceLevel = curLevel + 1;
    window.sound.playUpgrade();
    if (curLevel === 0) {
      this.showToast(`Selamat! Anda resmi membeli Residence Level 1: ${nextTier.name}!`, 'success');
    } else {
      this.showToast(`Selamat! Tempat tinggal di-upgrade ke Level ${this.state.residenceLevel}: ${nextTier.name}!`, 'success');
    }
    this.saveGame();
    this.render();
  },

  getFoundationStatus() {
    const f = (this.state.foundation && typeof this.state.foundation === 'object')
      ? this.state.foundation
      : { founded: false, name: '', foundedAt: null, totalDonated: 0, causes: {}, donationHistory: [] };
    const tiers = typeof FOUNDATION_TIERS !== 'undefined' ? FOUNDATION_TIERS : [];
    const causes = typeof FOUNDATION_CAUSES !== 'undefined' ? FOUNDATION_CAUSES : [];
    const totalDonated = Math.max(0, f.totalDonated || 0);

    let tier = tiers[0] || { level: 1, title: 'Inisiatif Sosial', icon: '🌱', minDonation: 0, prestigeBonus: 0 };
    let nextTier = null;
    for (let i = 0; i < tiers.length; i++) {
      if (totalDonated >= tiers[i].minDonation) {
        tier = tiers[i];
        nextTier = tiers[i + 1] || null;
      }
    }

    let donationPrestige = 0;
    causes.forEach(c => {
      const amt = (f.causes && f.causes[c.id]) || 0;
      donationPrestige += Math.floor((amt / 1000000000) * (c.prestigePerBillion || 1000));
    });

    const fundingPkgs = typeof FOUNDATION_FUNDING_PACKAGES !== 'undefined' ? FOUNDATION_FUNDING_PACKAGES : [];
    const fundingCounts = (f.fundingCounts && typeof f.fundingCounts === 'object') ? f.fundingCounts : {};
    let fundingPrestige = 0;
    fundingPkgs.forEach(pkg => {
      const cnt = fundingCounts[pkg.id] || 0;
      fundingPrestige += cnt * (pkg.prestige || 0);
    });

    const totalPrestige = f.founded ? ((tier.prestigeBonus || 0) + donationPrestige + fundingPrestige) : 0;
    let progressPct = 100;
    if (nextTier) {
      const span = Math.max(1, nextTier.minDonation - tier.minDonation);
      progressPct = Math.min(100, Math.max(0, Math.round(((totalDonated - tier.minDonation) / span) * 100)));
    }

    return {
      founded: !!f.founded,
      name: f.name || (typeof FOUNDATION_CONFIG !== 'undefined' ? FOUNDATION_CONFIG.defaultName : 'Yayasan Filantropi'),
      foundedAt: f.foundedAt,
      totalDonated,
      totalFunded: f.totalFunded || 0,
      fundingCount: f.fundingCount || 0,
      fundingCounts,
      causes: f.causes || {},
      donationHistory: Array.isArray(f.donationHistory) ? f.donationHistory : [],
      tier,
      nextTier,
      progressPct,
      totalPrestige
    };
  },

  createFoundation() {
    const cfg = typeof FOUNDATION_CONFIG !== 'undefined'
      ? FOUNDATION_CONFIG
      : { foundingCost: 5000000000, defaultName: 'Yayasan Filantropi Nusantara' };

    if (this.state.foundation && this.state.foundation.founded) {
      this.showToast('Anda sudah mendirikan Foundation!', 'info');
      return;
    }

    if (this.state.cash < cfg.foundingCost) {
      window.sound.playError();
      this.showToast(`Uang tunai belum cukup untuk mendirikan Foundation! Butuh ${this.formatMoney(cfg.foundingCost)}.`, 'error');
      return;
    }

    const input = document.getElementById('foundation-name-input');
    const rawName = input ? input.value.trim() : '';
    const finalName = rawName.length >= 3 ? rawName.slice(0, 48) : cfg.defaultName;

    this.state.cash -= cfg.foundingCost;
    this.state.foundation = {
      founded: true,
      name: finalName,
      foundedAt: Date.now(),
      totalDonated: 0,
      totalFunded: 0,
      fundingCount: 0,
      fundingCounts: {},
      causes: { education: 0, health: 0, environment: 0, disaster: 0 },
      donationHistory: []
    };

    window.sound.playUpgrade();
    this.showToast(`🏛️ Selamat! "${finalName}" resmi berdiri! Mulai berdonasi untuk membangun reputasi global.`, 'success');
    this.saveGame();
    this.render();
  },

  renameFoundation() {
    if (!this.state.foundation || !this.state.foundation.founded) return;
    const currentName = this.state.foundation.name || 'Yayasan Filantropi Nusantara';
    const nextName = prompt('Masukkan nama baru untuk Foundation Anda:', currentName);
    if (!nextName) return;
    const cleaned = nextName.trim().slice(0, 48);
    if (cleaned.length < 3) {
      this.showToast('Nama Foundation minimal 3 karakter!', 'error');
      return;
    }
    this.state.foundation.name = cleaned;
    window.sound.playClick();
    this.showToast(`Nama Foundation diubah menjadi "${cleaned}".`, 'success');
    this.saveGame();
    this.render();
  },

  donateToFoundation(causeId, amount) {
    if (!this.state.foundation || !this.state.foundation.founded) {
      window.sound.playError();
      this.showToast('Dirikan Foundation terlebih dahulu sebelum berdonasi!', 'error');
      return;
    }
    const causes = typeof FOUNDATION_CAUSES !== 'undefined' ? FOUNDATION_CAUSES : [];
    const cause = causes.find(c => c.id === causeId);
    if (!cause) return;

    const cleanAmount = Math.floor(Number(amount) || 0);
    if (cleanAmount <= 0) {
      window.sound.playError();
      this.showToast('Masukkan nominal donasi yang valid!', 'error');
      return;
    }
    if (this.state.cash < cleanAmount) {
      window.sound.playError();
      this.showToast(`Uang tunai belum cukup untuk berdonasi ${this.formatCompact(cleanAmount)}!`, 'error');
      return;
    }

    const prevLevel = this.getFoundationStatus().tier.level;

    this.state.cash -= cleanAmount;
    this.state.foundation.totalDonated = (this.state.foundation.totalDonated || 0) + cleanAmount;
    if (!this.state.foundation.causes) this.state.foundation.causes = {};
    this.state.foundation.causes[causeId] = (this.state.foundation.causes[causeId] || 0) + cleanAmount;
    if (!Array.isArray(this.state.foundation.donationHistory)) this.state.foundation.donationHistory = [];
    this.state.foundation.donationHistory.unshift({
      causeId,
      causeName: cause.name,
      icon: cause.icon,
      amount: cleanAmount,
      timestamp: Date.now()
    });
    if (this.state.foundation.donationHistory.length > 15) {
      this.state.foundation.donationHistory.length = 15;
    }

    const nextStatus = this.getFoundationStatus();
    if (nextStatus.tier.level > prevLevel) {
      window.sound.playUpgrade();
      this.showToast(`🎉 Foundation naik ke Level ${nextStatus.tier.level}: ${nextStatus.tier.title}!`, 'success');
    } else {
      window.sound.playCash();
      this.showToast(`${cause.icon} Donasi ${this.formatCompact(cleanAmount)} berhasil disalurkan ke ${cause.name}!`, 'success');
    }
    this.saveGame();
    this.render();
  },

  donateFoundationCustom(causeId) {
    const input = document.getElementById('foundation-custom-amount');
    const amountM = parseFloat(input ? input.value : 0) || 0;
    if (amountM <= 0) {
      window.sound.playError();
      this.showToast('Masukkan nominal donasi (dalam Miliar Rp)!', 'error');
      return;
    }
    this.donateToFoundation(causeId, Math.round(amountM * 1000000000));
  },

  fundFoundationPackage(pkgId) {
    if (!this.state.foundation || !this.state.foundation.founded) {
      window.sound.playError();
      this.showToast('Dirikan Foundation terlebih dahulu sebelum melakukan pembiayaan!', 'error');
      return;
    }
    const pkgs = typeof FOUNDATION_FUNDING_PACKAGES !== 'undefined' ? FOUNDATION_FUNDING_PACKAGES : [];
    const pkg = pkgs.find(p => p.id === pkgId);
    if (!pkg) return;

    if (this.state.cash < pkg.cost) {
      window.sound.playError();
      this.showToast(`Uang tunai belum cukup untuk ${pkg.name}! Butuh ${this.formatCompact(pkg.cost)}.`, 'error');
      return;
    }

    const prevLevel = this.getFoundationStatus().tier.level;

    this.state.cash -= pkg.cost;
    this.state.foundation.totalDonated = (this.state.foundation.totalDonated || 0) + pkg.cost;
    this.state.foundation.totalFunded = (this.state.foundation.totalFunded || 0) + pkg.cost;
    this.state.foundation.fundingCount = (this.state.foundation.fundingCount || 0) + 1;
    if (!this.state.foundation.fundingCounts || typeof this.state.foundation.fundingCounts !== 'object') {
      this.state.foundation.fundingCounts = {};
    }
    this.state.foundation.fundingCounts[pkgId] = (this.state.foundation.fundingCounts[pkgId] || 0) + 1;

    if (!Array.isArray(this.state.foundation.donationHistory)) this.state.foundation.donationHistory = [];
    this.state.foundation.donationHistory.unshift({
      causeId: pkg.id,
      causeName: `Pembiayaan: ${pkg.name}`,
      icon: pkg.icon,
      amount: pkg.cost,
      timestamp: Date.now()
    });
    if (this.state.foundation.donationHistory.length > 15) {
      this.state.foundation.donationHistory.length = 15;
    }

    const countNow = this.state.foundation.fundingCounts[pkgId];
    const nextStatus = this.getFoundationStatus();
    if (nextStatus.tier.level > prevLevel) {
      window.sound.playUpgrade();
      this.showToast(`🎉 Pembiayaan #${countNow} berhasil! Foundation naik ke Level ${nextStatus.tier.level}: ${nextStatus.tier.title}!`, 'success');
    } else {
      window.sound.playCash();
      this.showToast(`${pkg.icon} ${pkg.name} berhasil dibiayai (${countNow}× total) • +${pkg.prestige.toLocaleString()} Prestise!`, 'success');
    }
    this.saveGame();
    this.render();
  },

  buyCollectionItem(collKey, itemId) {
    if (typeof COLLECTIONS_CATALOG === 'undefined' || !COLLECTIONS_CATALOG[collKey]) return;
    const item = COLLECTIONS_CATALOG[collKey].find(x => x.id === itemId);
    if (!item) return;

    this.state.collections = this.state.collections || {};
    this.state.collections[collKey] = this.state.collections[collKey] || [];

    if (this.state.collections[collKey].includes(itemId)) {
      this.showToast('Barang koleksi ini sudah Anda miliki dalam galeri!', 'info');
      return;
    }

    if (this.state.cash < item.price) {
      window.sound.playError();
      this.showToast('Uang tunai belum cukup untuk membeli koleksi ini!', 'error');
      return;
    }

    this.state.cash -= item.price;
    this.state.collections[collKey].push(itemId);
    window.sound.playUpgrade();
    this.showToast(`Koleksi Baru! ${item.name} berhasil Anda peroleh!`, 'success');
    this.saveGame();
    this.render();
  },

  sellCollectionItem(collKey, itemId) {
    if (typeof COLLECTIONS_CATALOG === 'undefined' || !COLLECTIONS_CATALOG[collKey]) return;
    if (!this.state.collections || !Array.isArray(this.state.collections[collKey])) return;

    const idx = this.state.collections[collKey].indexOf(itemId);
    if (idx === -1) return;

    const item = COLLECTIONS_CATALOG[collKey].find(x => x.id === itemId);
    if (!item) return;

    const sellPrice = Math.round(item.price * 0.75);
    this.state.collections[collKey].splice(idx, 1);
    this.state.cash += sellPrice;
    window.sound.playCash();
    this.showToast(`Berhasil melelang ${item.name} seharga ${this.formatCompact(sellPrice)}!`, 'info');
    this.saveGame();
    this.render();
  },

  openCollectionItemModal(collKey, itemId) {
    if (typeof COLLECTIONS_CATALOG === 'undefined' || !COLLECTIONS_CATALOG[collKey]) return;
    const item = COLLECTIONS_CATALOG[collKey].find(x => x.id === itemId);
    if (!item) return;

    const modal = document.getElementById('collection-detail-modal');
    if (!modal) return;

    const collLabels = {
      coins: 'Koleksi Koin Kuno',
      paintings: 'Galeri Lukisan',
      unique: 'Barang Unik & Artefak',
      retro_cars: 'Mobil Klasik Vintage',
      jewels: 'Perhiasan & Mahkota',
      stamps: 'Filateli Perangko'
    };

    const ownedIds = (this.state.collections && this.state.collections[collKey]) || [];
    const isOwned = ownedIds.includes(item.id);
    const canAfford = this.state.cash >= item.price;
    const sellVal = Math.round(item.price * 0.75);

    const mediaEl = document.getElementById('collection-detail-media');
    if (mediaEl) {
      if (item.image) {
        mediaEl.innerHTML = `<img src="${item.image}" alt="${item.name}" class="w-full h-full object-contain bg-slate-950">`;
      } else {
        mediaEl.innerHTML = `
          <div class="w-full h-full bg-gradient-to-br from-amber-500/20 via-slate-900 to-slate-950 flex items-center justify-center relative">
            <div class="w-36 h-36 rounded-full bg-amber-500/10 border border-amber-400/30 flex items-center justify-center shadow-2xl">
              <span class="text-7xl select-none">${item.icon || '💎'}</span>
            </div>
          </div>
        `;
      }
    }

    const catEl = document.getElementById('collection-detail-category');
    if (catEl) catEl.innerText = collLabels[collKey] || 'Koleksi Eksklusif';

    const nameEl = document.getElementById('collection-detail-name');
    if (nameEl) nameEl.innerText = item.name;

    const prestigeEl = document.getElementById('collection-detail-prestige');
    if (prestigeEl) prestigeEl.innerText = `⭐ +${(item.prestige || 0).toLocaleString()} Prestise`;

    const statusEl = document.getElementById('collection-detail-status');
    if (statusEl) {
      if (isOwned) statusEl.classList.remove('hidden');
      else statusEl.classList.add('hidden');
    }

    const priceEl = document.getElementById('collection-detail-price');
    if (priceEl) priceEl.innerText = this.formatMoney(item.price);

    const actionsEl = document.getElementById('collection-detail-actions');
    if (actionsEl) {
      if (isOwned) {
        actionsEl.innerHTML = `
          <button onclick="game.closeCollectionItemModal()" class="btn-press flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold">
            Tutup
          </button>
          <button onclick="game.sellCollectionItem('${collKey}', '${item.id}'); game.openCollectionItemModal('${collKey}', '${item.id}');" class="btn-press flex-1 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-bold">
            Lelang (${this.formatCompact(sellVal)})
          </button>
        `;
      } else {
        actionsEl.innerHTML = `
          <button onclick="game.closeCollectionItemModal()" class="btn-press py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-bold">
            Tutup
          </button>
          <button onclick="game.buyCollectionItem('${collKey}', '${item.id}'); game.openCollectionItemModal('${collKey}', '${item.id}');" class="btn-press flex-1 py-2.5 rounded-xl font-black text-xs transition ${
            canAfford
              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md shadow-amber-400/20'
              : 'bg-slate-800 text-slate-400 border border-slate-700'
          }">
            Beli Koleksi (${this.formatCompact(item.price)})
          </button>
        `;
      }
    }

    modal.classList.remove('hidden');
  },

  closeCollectionItemModal() {
    const modal = document.getElementById('collection-detail-modal');
    if (modal) modal.classList.add('hidden');
  },

  buyStock(symbol, shares) {
    const price = this.stockPrices[symbol];
    if (!price || shares <= 0) return;

    const totalShares = this.getStockTotalShares(symbol);
    const currentShares = (this.state.stocks[symbol] && this.state.stocks[symbol].shares) || 0;
    const remainingShares = Math.max(0, totalShares - currentShares);
    if (remainingShares <= 0) {
      window.sound.playError();
      this.showToast(`Anda sudah memiliki 100% saham ${symbol}! Tidak bisa membeli lebih dari total saham perusahaan.`, 'warning');
      return;
    }

    const cappedShares = Math.min(shares, remainingShares);
    const totalCost = price * cappedShares;
    if (this.state.cash < totalCost) {
      window.sound.playError();
      this.showToast('Uang tunai tidak cukup untuk membeli saham ini!', 'error');
      return;
    }

    this.state.cash -= totalCost;
    if (!this.state.stocks[symbol]) {
      this.state.stocks[symbol] = { shares: 0, totalCost: 0 };
    }
    this.state.stocks[symbol].shares += cappedShares;
    this.state.stocks[symbol].totalCost += totalCost;

    window.sound.playCash();
    if (cappedShares < shares) {
      this.showToast(`Pembelian dibatasi ${cappedShares.toLocaleString()} lembar agar kepemilikan ${symbol} tepat 100%!`, 'info');
    } else {
      this.showToast(`Membeli ${cappedShares.toLocaleString()} lembar ${symbol} seharga ${this.formatCompact(totalCost)}`, 'success');
    }
    this.saveGame();
    this.render();
  },

  sellStock(symbol, shares) {
    const price = this.stockPrices[symbol];
    const userStock = this.state.stocks[symbol];
    if (!price || !userStock || userStock.shares < shares || shares <= 0) {
      window.sound.playError();
      this.showToast('Jumlah lembar saham tidak mencukupi untuk dijual!', 'error');
      return;
    }

    const totalRevenue = price * shares;
    const avgCostPerShare = userStock.shares > 0 ? (userStock.totalCost / userStock.shares) : 0;
    const costBasis = Math.round(avgCostPerShare * shares);
    const profit = Math.round(totalRevenue - costBasis);

    userStock.shares -= shares;
    userStock.totalCost = Math.max(0, userStock.totalCost - costBasis);
    this.state.cash += totalRevenue;

    // Catat akumulasi keuntungan trading saham
    if (!this.state.stats) {
      this.state.stats = { stockTradingProfit: 0, cryptoTradingProfit: 0, dividendsEarned: 0, businessEarnings: 0, rentalEarnings: 0 };
    }
    this.state.stats.stockTradingProfit = (this.state.stats.stockTradingProfit || 0) + profit;

    window.sound.playCash();
    const profitSign = profit >= 0 ? '+' : '-';
    this.showToast(`Menjual ${shares.toLocaleString()} lembar ${symbol} seharga ${this.formatCompact(totalRevenue)} (Profit: ${profitSign}${this.formatCompact(Math.abs(profit))})`, 'info');
    this.saveGame();
    this.render();
  },

  buyCrypto(symbol, spendCash) {
    const price = this.cryptoPrices[symbol];
    if (!price || spendCash <= 0) return;

    const totalSupply = this.getCryptoTotalSupply(symbol);
    const currentAmount = (this.state.crypto[symbol] && this.state.crypto[symbol].amount) || 0;
    const remainingSupply = Math.max(0, totalSupply - currentAmount);
    if (remainingSupply <= 0.0000001) {
      window.sound.playError();
      this.showToast(`Anda sudah menguasai 100% total suplai ${symbol}! Tidak dapat membeli lagi.`, 'warning');
      return;
    }

    let finalSpend = Math.round(spendCash);
    let amount = finalSpend / price;
    let wasCapped = false;
    if (amount > remainingSupply) {
      amount = remainingSupply;
      finalSpend = Math.max(1, Math.round(amount * price));
      wasCapped = true;
    }

    if (this.state.cash < finalSpend) {
      window.sound.playError();
      this.showToast('Uang tunai tidak mencukupi!', 'error');
      return;
    }

    this.state.cash -= finalSpend;
    if (!this.state.crypto[symbol]) {
      this.state.crypto[symbol] = { amount: 0, totalCost: 0 };
    }
    this.state.crypto[symbol].amount += amount;
    this.state.crypto[symbol].totalCost += finalSpend;

    const displayAmt = amount < 0.0001 ? amount.toFixed(6) : amount.toFixed(4);
    window.sound.playCash();
    if (wasCapped) {
      this.showToast(`Pembelian dibatasi ${displayAmt} ${symbol} agar kepemilikan tepat 100% total suplai!`, 'info');
    } else {
      this.showToast(`Membeli ${displayAmt} ${symbol} seharga ${this.formatCompact(finalSpend)}`, 'success');
    }
    this.saveGame();
    this.render();
  },

  sellCrypto(symbol, fraction) {
    const price = this.cryptoPrices[symbol];
    const userCrypto = this.state.crypto[symbol];
    if (!price || !userCrypto || userCrypto.amount <= 0.0000001) {
      window.sound.playError();
      this.showToast('Saldo koin kripto Anda kosong!', 'error');
      return;
    }

    const isFullSell = fraction >= 0.99999;
    const amountToSell = isFullSell ? userCrypto.amount : userCrypto.amount * fraction;
    const totalRevenue = amountToSell * price;
    const costBasis = isFullSell ? userCrypto.totalCost : Math.round(userCrypto.totalCost * fraction);
    const profit = Math.round(totalRevenue - costBasis);

    if (isFullSell || (userCrypto.amount - amountToSell) <= 0.0000001) {
      userCrypto.amount = 0;
      userCrypto.totalCost = 0;
    } else {
      userCrypto.amount -= amountToSell;
      userCrypto.totalCost = Math.max(0, userCrypto.totalCost - costBasis);
    }
    this.state.cash += totalRevenue;

    // Catat akumulasi keuntungan trading kripto
    if (!this.state.stats) {
      this.state.stats = { stockTradingProfit: 0, cryptoTradingProfit: 0, dividendsEarned: 0, businessEarnings: 0, rentalEarnings: 0 };
    }
    this.state.stats.cryptoTradingProfit = (this.state.stats.cryptoTradingProfit || 0) + profit;

    window.sound.playCash();
    const profitSign = profit >= 0 ? '+' : '-';
    this.showToast(`Menjual ${amountToSell.toFixed(4)} ${symbol} seharga ${this.formatCompact(totalRevenue)} (Profit: ${profitSign}${this.formatCompact(Math.abs(profit))})`, 'info');
    this.saveGame();
    this.render();
  },

  simulateMarketTick(forceLargeChange = false) {
    STOCKS_CATALOG.forEach(stock => {
      const vol = stock.volatility * (forceLargeChange ? 2.5 : 1);
      const deltaPercent = (Math.random() - 0.495) * vol;
      let newPrice = Math.round(this.stockPrices[stock.symbol] * (1 + deltaPercent));
      newPrice = Math.max(Math.round(stock.basePrice * 0.25), Math.min(newPrice, stock.basePrice * 5));
      this.stockPrices[stock.symbol] = newPrice;

      const history = this.stockHistories[stock.symbol];
      history.push(newPrice);
      if (history.length > 20) history.shift();
    });

    CRYPTO_CATALOG.forEach(coin => {
      const vol = coin.volatility * (forceLargeChange ? 2.5 : 1);
      const deltaPercent = (Math.random() - 0.49) * vol;
      let newPrice = Math.round(this.cryptoPrices[coin.symbol] * (1 + deltaPercent));
      newPrice = Math.max(Math.round(coin.basePrice * 0.1), Math.min(newPrice, coin.basePrice * 10));
      this.cryptoPrices[coin.symbol] = newPrice;

      const history = this.cryptoHistories[coin.symbol];
      history.push(newPrice);
      if (history.length > 20) history.shift();
    });

    if (typeof COMMODITIES_CATALOG !== 'undefined') {
      COMMODITIES_CATALOG.forEach(comm => {
        const vol = comm.volatility * (forceLargeChange ? 2.5 : 1);
        const deltaPercent = (Math.random() - 0.495) * vol;
        let newPrice = Math.round((this.commodityPrices[comm.symbol] || comm.basePrice) * (1 + deltaPercent));
        newPrice = Math.max(Math.round(comm.basePrice * 0.2), Math.min(newPrice, comm.basePrice * 6));
        this.commodityPrices[comm.symbol] = newPrice;

        if (!this.commodityHistories[comm.symbol]) {
          this.commodityHistories[comm.symbol] = [newPrice];
        } else {
          const history = this.commodityHistories[comm.symbol];
          history.push(newPrice);
          if (history.length > 20) history.shift();
        }
      });
    }

    // Update detail view if open
    if (this.stockView === 'detail' && this.selectedStockSymbol) {
      this.renderStockDetail(this.selectedStockSymbol);
    }
    if (this.cryptoView === 'detail' && this.selectedCryptoSymbol) {
      this.renderCryptoDetail(this.selectedCryptoSymbol);
    }

    // Update performa market alpha Hedge Fund
    if (Array.isArray(this.state.businesses)) {
      this.state.businesses.forEach(biz => {
        if (biz.sectorId === 'hedge_fund') {
          const strat = (typeof HEDGE_FUND_STRATEGIES !== 'undefined'
            ? HEDGE_FUND_STRATEGIES.find(s => s.id === (biz.strategyId || 'arbitrage'))
            : null) || { volatility: 0.08 };
          const swing = (Math.random() - 0.45) * strat.volatility * 2;
          const nextAlpha = Math.max(0.55, Math.min(1.65, 1.0 + swing));
          biz.marketAlpha = Number(nextAlpha.toFixed(2));
        }
      });
    }

    // Cek Likuidasi Posisi Komoditas Aktif (-98% margin loss)
    if (Array.isArray(this.state.commodityPositions) && this.state.commodityPositions.length > 0) {
      let liquidated = 0;
      this.state.commodityPositions = this.state.commodityPositions.filter(pos => {
        const curPrice = (this.commodityPrices && this.commodityPrices[pos.symbol]) || pos.entryPrice;
        const priceChange = (curPrice - pos.entryPrice) / pos.entryPrice;
        const pnlRate = (pos.type === 'LONG' ? priceChange : -priceChange) * (pos.leverage || 1);
        if (pnlRate <= -0.98) {
          liquidated++;
          return false;
        }
        return true;
      });
      if (liquidated > 0) {
        window.sound.playError();
        this.showToast(`🚨 PERINGATAN MARGIN CALL: ${liquidated} kontrak trading komoditas Anda terlikuidasi otomatis (rugi 100%) akibat pergerakan pasar tajam!`, 'error');
        this.saveGame();
        this.render();
      }
    }
  },

  updateMarketCountdown(secRemaining) {
    const el = document.getElementById('market-refresh-countdown');
    if (!el) return;
    if (secRemaining <= 0) {
      el.textContent = '⏱️ Memperbarui Harga...';
    } else {
      el.textContent = `⏱️ Update Pasar: ${secRemaining}s`;
    }
  },

  updateOpenMarketModal() {
    // 1. Update stock modal if open
    const stockModal = document.getElementById('stock-modal');
    if (stockModal && !stockModal.classList.contains('hidden') && this.stockDetailSymbol) {
      const price = this.stockPrices[this.stockDetailSymbol];
      const priceEl = document.getElementById('stock-modal-price');
      if (priceEl) priceEl.innerText = this.formatMoney(price);
      if (typeof this.calculateStockBuy === 'function') this.calculateStockBuy();
    }

    // 2. Update crypto modal if open
    const cryptoModal = document.getElementById('crypto-modal');
    if (cryptoModal && !cryptoModal.classList.contains('hidden') && this.cryptoDetailSymbol) {
      const price = this.cryptoPrices[this.cryptoDetailSymbol];
      const priceEl = document.getElementById('crypto-modal-price');
      if (priceEl) priceEl.innerText = this.formatMoney(price);
      if (typeof this.calculateCryptoBuy === 'function') this.calculateCryptoBuy();
    }

    // 3. Update commodity modal if open
    const commModal = document.getElementById('commodity-modal');
    if (commModal && !commModal.classList.contains('hidden') && this.commodityDetailSymbol) {
      const price = this.commodityPrices[this.commodityDetailSymbol];
      const priceEl = document.getElementById('commodity-modal-price');
      if (priceEl) priceEl.innerText = this.formatMoney(price);
      if (typeof this.updateCommodityOrderSummary === 'function') this.updateCommodityOrderSummary();
    }
  },

  // ------------------------------------------
  // TRADING SAHAM DENGAN INPUT CUSTOM
  // ------------------------------------------
  openStockModal(symbol) {
    this.openStockDetail(symbol);
    return;
    this.stockDetailSymbol = symbol;
    const stock = STOCKS_CATALOG.find(x => x.symbol === symbol);
    const userHold = this.state.stocks[symbol] || { shares: 0, totalCost: 0 };
    const price = this.stockPrices[symbol];

    const modal = document.getElementById('stock-modal');
    if (!modal) return;

    document.getElementById('stock-modal-title').innerText = `${stock.icon} ${stock.name} (${stock.symbol})`;
    document.getElementById('stock-modal-price').innerText = this.formatMoney(price);
    document.getElementById('stock-modal-owned').innerText = `${userHold.shares.toLocaleString()} Lembar (${this.formatCompact(userHold.shares * price)})`;
    document.getElementById('stock-modal-dividend').innerText = `+${(stock.dividendYieldHourly * 100).toFixed(2)}%/jam`;

    // Maksimal lembar saham yang mampu dibeli dari saldo kas tunai
    const maxBuy = price > 0 ? Math.floor(this.state.cash / price) : 0;
    const maxBuyEl = document.getElementById('stock-modal-max-buy');
    if (maxBuyEl) maxBuyEl.innerText = `${maxBuy.toLocaleString()} Lembar (${this.formatCompact(maxBuy * price)})`;

    // Reset input form
    const buyInput = document.getElementById('stock-buy-input');
    if (buyInput) buyInput.value = '';
    const sellInput = document.getElementById('stock-sell-input');
    if (sellInput) sellInput.value = '';
    this.onStockBuyInputChange('');
    this.onStockSellInputChange('');

    modal.classList.remove('hidden');
  },

  closeStockModal() {
    const modal = document.getElementById('stock-modal');
    if (modal) modal.classList.add('hidden');
  },

  onStockBuyInputChange(val) {
    const shares = parseInt(val) || 0;
    const price = (this.stockPrices && this.stockPrices[this.stockDetailSymbol]) || 0;
    const cost = shares * price;
    const preview = document.getElementById('stock-buy-preview');
    if (preview) preview.innerText = `Estimasi: ${this.formatMoney(cost)}`;
  },

  setStockBuyInput(shares) {
    const price = (this.stockPrices && this.stockPrices[this.stockDetailSymbol]) || 1;
    if (shares === 'max') {
      const totalShares = this.getStockTotalShares(this.stockDetailSymbol);
      const currentShares = (this.state.stocks[this.stockDetailSymbol] && this.state.stocks[this.stockDetailSymbol].shares) || 0;
      const remainingShares = Math.max(0, totalShares - currentShares);
      shares = Math.min(remainingShares, Math.floor(this.state.cash / price));
    }
    const input = document.getElementById('stock-buy-input');
    if (input) input.value = shares > 0 ? shares : '';
    this.onStockBuyInputChange(shares);
  },

  buyStockCustom() {
    const input = document.getElementById('stock-buy-input');
    const shares = parseInt(input ? input.value : 0) || 0;
    if (shares <= 0) {
      window.sound.playError();
      this.showToast('Ketik jumlah lembar saham yang ingin dibeli terlebih dahulu!', 'error');
      return;
    }
    this.buyStock(this.stockDetailSymbol, shares);
    this.openStockModal(this.stockDetailSymbol);
  },

  onStockSellInputChange(val) {
    const shares = parseInt(val) || 0;
    const price = (this.stockPrices && this.stockPrices[this.stockDetailSymbol]) || 0;
    const revenue = shares * price;
    const preview = document.getElementById('stock-sell-preview');
    if (preview) preview.innerText = `Estimasi: ${this.formatMoney(revenue)}`;
  },

  setStockSellInput(shares) {
    const userHold = this.state.stocks[this.stockDetailSymbol] || { shares: 0 };
    if (shares === 'all') {
      shares = userHold.shares;
    }
    const input = document.getElementById('stock-sell-input');
    if (input) input.value = shares > 0 ? shares : '';
    this.onStockSellInputChange(shares);
  },

  sellStockCustom() {
    const input = document.getElementById('stock-sell-input');
    const shares = parseInt(input ? input.value : 0) || 0;
    if (shares <= 0) {
      window.sound.playError();
      this.showToast('Ketik jumlah lembar saham yang ingin dijual terlebih dahulu!', 'error');
      return;
    }
    this.sellStock(this.stockDetailSymbol, shares);
    this.openStockModal(this.stockDetailSymbol);
  },

  buyStockQuick(shares) {
    if (shares === 'max') {
      const price = this.stockPrices[this.stockDetailSymbol];
      const totalShares = this.getStockTotalShares(this.stockDetailSymbol);
      const currentShares = (this.state.stocks[this.stockDetailSymbol] && this.state.stocks[this.stockDetailSymbol].shares) || 0;
      const remainingShares = Math.max(0, totalShares - currentShares);
      shares = Math.min(remainingShares, Math.floor(this.state.cash / price));
    }
    this.buyStock(this.stockDetailSymbol, parseInt(shares));
    this.openStockModal(this.stockDetailSymbol);
  },

  sellStockQuick(shares) {
    const userHold = this.state.stocks[this.stockDetailSymbol] || { shares: 0 };
    if (shares === 'max') {
      shares = userHold.shares;
    }
    this.sellStock(this.stockDetailSymbol, parseInt(shares));
    this.openStockModal(this.stockDetailSymbol);
  },

  // ------------------------------------------
  // TRADING KRIPTO DENGAN INPUT CUSTOM
  // ------------------------------------------
  openCryptoModal(symbol) {
    this.openCryptoDetail(symbol);
    return;
    this.cryptoDetailSymbol = symbol;
    const coin = CRYPTO_CATALOG.find(x => x.symbol === symbol);
    const userHold = this.state.crypto[symbol] || { amount: 0, totalCost: 0 };
    const price = this.cryptoPrices[symbol];

    const modal = document.getElementById('crypto-modal');
    if (!modal) return;

    document.getElementById('crypto-modal-title').innerText = `${coin.icon} ${coin.name} (${coin.symbol})`;
    document.getElementById('crypto-modal-price').innerText = this.formatMoney(price);
    const displayAmount = userHold.amount > 0.00001 ? userHold.amount : 0;
    document.getElementById('crypto-modal-owned').innerText = `${displayAmount.toFixed(4)} ${coin.symbol} (${this.formatCompact(displayAmount * price)})`;

    // Maksimal koin kripto yang mampu dibeli dari saldo kas tunai
    const maxBuy = price > 0 ? (this.state.cash / price) : 0;
    const maxBuyEl = document.getElementById('crypto-modal-max-buy');
    if (maxBuyEl) maxBuyEl.innerText = `${maxBuy.toFixed(4)} ${coin.symbol} (${this.formatCompact(this.state.cash)})`;

    // Reset input form
    const buyInput = document.getElementById('crypto-buy-input');
    if (buyInput) buyInput.value = '';
    const sellInput = document.getElementById('crypto-sell-input');
    if (sellInput) sellInput.value = '';
    this.onCryptoBuyInputChange('');
    this.onCryptoSellInputChange('');

    modal.classList.remove('hidden');
  },

  closeCryptoModal() {
    const modal = document.getElementById('crypto-modal');
    if (modal) modal.classList.add('hidden');
  },

  onCryptoBuyInputChange(val) {
    const amount = parseFloat(val) || 0;
    const price = (this.cryptoPrices && this.cryptoPrices[this.cryptoDetailSymbol]) || 0;
    const cost = Math.round(amount * price);
    const preview = document.getElementById('crypto-buy-preview');
    if (preview) preview.innerText = `Estimasi: ${this.formatMoney(cost)}`;
  },

  setCryptoBuyPercent(percent) {
    const price = (this.cryptoPrices && this.cryptoPrices[this.cryptoDetailSymbol]) || 1;
    const totalSupply = this.getCryptoTotalSupply(this.cryptoDetailSymbol);
    const currentAmount = (this.state.crypto[this.cryptoDetailSymbol] && this.state.crypto[this.cryptoDetailSymbol].amount) || 0;
    const remainingSupply = Math.max(0, totalSupply - currentAmount);
    const spend = this.state.cash * (percent / 100);
    const amount = Math.min(remainingSupply, spend / price);
    const input = document.getElementById('crypto-buy-input');
    if (input) input.value = amount > 0 ? (amount < 0.0001 ? Number(amount.toFixed(8)).toString() : Number(amount.toFixed(6)).toString()) : '';
    this.onCryptoBuyInputChange(input ? input.value : 0);
  },

  buyCryptoCustom() {
    const input = document.getElementById('crypto-buy-input');
    const amount = parseFloat(input ? input.value : 0) || 0;
    if (amount <= 0) {
      window.sound.playError();
      this.showToast('Ketik jumlah koin kripto yang ingin dibeli terlebih dahulu!', 'error');
      return;
    }
    const price = (this.cryptoPrices && this.cryptoPrices[this.cryptoDetailSymbol]) || 0;
    const spendCash = Math.round(amount * price);
    this.buyCrypto(this.cryptoDetailSymbol, spendCash);
    this.openCryptoModal(this.cryptoDetailSymbol);
  },

  onCryptoSellInputChange(val) {
    const amount = parseFloat(val) || 0;
    const price = (this.cryptoPrices && this.cryptoPrices[this.cryptoDetailSymbol]) || 0;
    const revenue = Math.round(amount * price);
    const preview = document.getElementById('crypto-sell-preview');
    if (preview) preview.innerText = `Estimasi: ${this.formatMoney(revenue)}`;
  },

  setCryptoSellPercent(percent) {
    const userHold = this.state.crypto[this.cryptoDetailSymbol] || { amount: 0 };
    if (userHold.amount <= 0.00001) return;
    const input = document.getElementById('crypto-sell-input');
    if (!input) return;
    if (percent >= 100) {
      input.value = Number(userHold.amount.toFixed(8)).toString();
    } else {
      const amount = userHold.amount * (percent / 100);
      input.value = amount > 0 ? Number(amount.toFixed(8)).toString() : '';
    }
    this.onCryptoSellInputChange(input.value);
  },

  sellCryptoCustom() {
    const input = document.getElementById('crypto-sell-input');
    const amount = parseFloat(input ? input.value : 0) || 0;
    const userHold = this.state.crypto[this.cryptoDetailSymbol] || { amount: 0 };
    if (amount <= 0 || userHold.amount <= 0.00001) {
      window.sound.playError();
      this.showToast('Ketik jumlah koin kripto yang ingin dijual terlebih dahulu!', 'error');
      return;
    }
    // Jika jumlah jual sama dengan atau melebihi saldo koin (atau selisih mikroskopis), jual 100%
    const isSellAll = amount >= userHold.amount || Math.abs(amount - userHold.amount) <= 0.00005;
    const fraction = isSellAll ? 1.0 : Math.min(1.0, amount / userHold.amount);
    this.sellCrypto(this.cryptoDetailSymbol, fraction);
    const rem = this.state.crypto[this.cryptoDetailSymbol];
    if (!rem || rem.amount <= 0.00001) {
      this.closeCryptoModal();
    } else {
      this.openCryptoModal(this.cryptoDetailSymbol);
    }
  },

  buyCryptoPercent(percent) {
    const spend = this.state.cash * (percent / 100);
    this.buyCrypto(this.cryptoDetailSymbol, spend);
    this.openCryptoModal(this.cryptoDetailSymbol);
  },

  sellCryptoPercent(percent) {
    this.sellCrypto(this.cryptoDetailSymbol, percent / 100);
    const rem = this.state.crypto[this.cryptoDetailSymbol];
    if (!rem || rem.amount <= 0.00001) {
      this.closeCryptoModal();
    } else {
      this.openCryptoModal(this.cryptoDetailSymbol);
    }
  },

  // ------------------------------------------
  // TRADING KOMODITAS (LONG / SHORT DENGAN LEVERAGE)
  // ------------------------------------------
  openCommodityModal(symbol, type = 'LONG') {
    this.commodityDetailSymbol = symbol;
    this.commodityOrderType = type;
    this.commodityOrderLeverage = this.commodityOrderLeverage || 5;

    const comm = (typeof COMMODITIES_CATALOG !== 'undefined' ? COMMODITIES_CATALOG : []).find(x => x.symbol === symbol);
    if (!comm) return;
    const price = (this.commodityPrices && this.commodityPrices[symbol]) || comm.basePrice;

    const modal = document.getElementById('commodity-modal');
    if (!modal) return;

    document.getElementById('commodity-modal-title').innerText = `${comm.icon} Kontrak ${comm.name} (${comm.symbol})`;
    document.getElementById('commodity-modal-price').innerText = `${this.formatMoney(price)} / ${comm.unit}`;

    // Set tombol arah dan leverage
    this.setCommodityOrderType(this.commodityOrderType, false);
    this.setCommodityOrderLeverage(this.commodityOrderLeverage, false);

    // Default margin input
    const defMargin = Math.min(this.state.cash, Math.max(10000000, Math.round(this.state.cash * 0.1)));
    const input = document.getElementById('commodity-margin-input');
    if (input) input.value = defMargin > 0 ? defMargin : '';

    const maxMarginEl = document.getElementById('commodity-max-margin-text');
    if (maxMarginEl) maxMarginEl.innerText = this.formatMoney(this.state.cash);

    this.updateCommodityOrderPreview();
    modal.classList.remove('hidden');
  },

  closeCommodityModal() {
    const modal = document.getElementById('commodity-modal');
    if (modal) modal.classList.add('hidden');
  },

  setCommodityOrderType(type, updatePreview = true) {
    this.commodityOrderType = type;
    const btnLong = document.getElementById('commodity-btn-type-long');
    const btnShort = document.getElementById('commodity-btn-type-short');
    if (btnLong && btnShort) {
      if (type === 'LONG') {
        btnLong.className = 'flex-1 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/20 transition';
        btnShort.className = 'flex-1 py-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white font-bold text-xs transition';
      } else {
        btnLong.className = 'flex-1 py-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white font-bold text-xs transition';
        btnShort.className = 'flex-1 py-2 rounded-xl bg-rose-600 text-white font-black text-xs shadow-md shadow-rose-600/20 transition';
      }
    }
    const orderBtn = document.getElementById('commodity-submit-order-btn');
    if (orderBtn) {
      if (type === 'LONG') {
        orderBtn.className = 'btn-press w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/25';
        orderBtn.innerText = 'Buka Posisi Kontrak LONG (Beli)';
      } else {
        orderBtn.className = 'btn-press w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-lg shadow-rose-600/25';
        orderBtn.innerText = 'Buka Posisi Kontrak SHORT (Jual)';
      }
    }
    if (updatePreview) this.updateCommodityOrderPreview();
  },

  setCommodityOrderLeverage(lev, updatePreview = true) {
    this.commodityOrderLeverage = lev;
    [1, 2, 5, 10, 20].forEach(l => {
      const btn = document.getElementById(`commodity-lev-btn-${l}`);
      if (btn) {
        if (l === lev) {
          btn.className = 'btn-press py-1.5 rounded-lg bg-amber-400 text-slate-950 font-black text-xs shadow transition';
        } else {
          btn.className = 'btn-press py-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white font-bold text-xs transition';
        }
      }
    });
    if (updatePreview) this.updateCommodityOrderPreview();
  },

  onCommodityMarginInputChange(val) {
    this.updateCommodityOrderPreview();
  },

  setCommodityMarginQuick(val) {
    const input = document.getElementById('commodity-margin-input');
    if (!input) return;
    if (val === 'max') {
      input.value = this.state.cash;
    } else if (typeof val === 'number') {
      input.value = Math.min(this.state.cash, val);
    }
    this.updateCommodityOrderPreview();
  },

  updateCommodityOrderPreview() {
    const input = document.getElementById('commodity-margin-input');
    const margin = parseInt(input ? input.value : 0) || 0;
    const lev = this.commodityOrderLeverage || 1;
    const posValue = margin * lev;
    const sym = this.commodityDetailSymbol;
    const curPrice = (this.commodityPrices && this.commodityPrices[sym]) || 1;

    const valEl = document.getElementById('commodity-preview-position-value');
    if (valEl) valEl.innerText = this.formatMoney(posValue);

    const liqPrice = this.commodityOrderType === 'LONG'
      ? Math.max(0, Math.round(curPrice * (1 - 0.98 / lev)))
      : Math.round(curPrice * (1 + 0.98 / lev));

    const liqEl = document.getElementById('commodity-preview-liq-price');
    if (liqEl) liqEl.innerText = this.formatMoney(liqPrice);
  },

  confirmOpenCommodityPosition() {
    const input = document.getElementById('commodity-margin-input');
    const margin = parseInt(input ? input.value : 0) || 0;

    if (margin <= 0) {
      window.sound.playError();
      this.showToast('Masukkan jumlah modal margin jaminan yang valid!', 'error');
      return;
    }

    if (this.state.cash < margin) {
      window.sound.playError();
      this.showToast('Uang kas tunai tidak mencukupi untuk membuka posisi kontrak ini!', 'error');
      return;
    }

    const sym = this.commodityDetailSymbol;
    const curPrice = (this.commodityPrices && this.commodityPrices[sym]) || 100000;
    const comm = (typeof COMMODITIES_CATALOG !== 'undefined' ? COMMODITIES_CATALOG : []).find(x => x.symbol === sym);
    const commName = comm ? comm.name : sym;

    this.state.cash -= margin;
    if (!Array.isArray(this.state.commodityPositions)) {
      this.state.commodityPositions = [];
    }

    const newPos = {
      id: 'cpos_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      symbol: sym,
      type: this.commodityOrderType,
      entryPrice: curPrice,
      margin: margin,
      leverage: this.commodityOrderLeverage,
      openedAt: this.state.gameHours
    };

    this.state.commodityPositions.push(newPos);
    this.closeCommodityModal();
    window.sound.playCash();
    this.showToast(`Berhasil membuka posisi ${newPos.type} ${commName} (${newPos.leverage}x Leverage) senilai ${this.formatCompact(margin * newPos.leverage)}!`, 'success');
    this.saveGame();
    this.render();
  },

  closeCommodityPosition(posId) {
    if (!Array.isArray(this.state.commodityPositions)) return;
    const idx = this.state.commodityPositions.findIndex(x => x.id === posId);
    if (idx === -1) return;

    const pos = this.state.commodityPositions[idx];
    const curPrice = (this.commodityPrices && this.commodityPrices[pos.symbol]) || pos.entryPrice;
    const priceChange = (curPrice - pos.entryPrice) / pos.entryPrice;
    const pnlRate = (pos.type === 'LONG' ? priceChange : -priceChange) * (pos.leverage || 1);
    const pnl = Math.round(pos.margin * pnlRate);
    const returnCash = Math.max(0, pos.margin + pnl);

    this.state.cash += returnCash;
    if (!this.state.stats) {
      this.state.stats = { stockTradingProfit: 0, cryptoTradingProfit: 0, commodityTradingProfit: 0, dividendsEarned: 0, businessEarnings: 0, rentalEarnings: 0 };
    }
    this.state.stats.commodityTradingProfit = (this.state.stats.commodityTradingProfit || 0) + pnl;

    this.state.commodityPositions.splice(idx, 1);
    window.sound.playCash();
    const sign = pnl >= 0 ? '+' : '-';
    this.showToast(`Posisi ${pos.type} ${pos.symbol} ditutup! PnL: ${sign}${this.formatMoney(Math.abs(pnl))} (${(pnlRate * 100).toFixed(1)}%). Kas cair: ${this.formatCompact(returnCash)}`, pnl >= 0 ? 'success' : 'warning');
    this.saveGame();
    this.render();
  }
});

// --- END js/modules/invest.js ---

// --- BEGIN js/modules/ui.js ---
// Business Empire: RichMan - UI Render & Template Module
Object.assign(GameEngine.prototype, {
  render() {
    this.renderHeader();
    if (this.activeTab === 'home') this.renderHomeTab();
    if (this.activeTab === 'business') {
      if (this.businessView === 'owned') this.renderOwnedBusinesses();
      else if (this.businessView === 'catalog') this.renderBusinessCatalog();
      else if (this.businessView === 'detail') this.renderBusinessDetail(this.selectedBizId);
    }
    if (this.activeTab === 'invest') this.renderInvestments();
    if (this.activeTab === 'luxury') this.renderLuxury();
    if (this.activeTab === 'bank') this.renderStatsAndSettings();
  },

  renderHomeTab() {
    const netWorth = this.calculateNetWorth();
    const rank = this.getCurrentRank();
    const hourly = this.calculateHourlyIncome();

    // 1. Hitung Komposisi Finansial
    let bizVal = 0;
    if (Array.isArray(this.state.businesses)) {
      this.state.businesses.forEach(b => {
        bizVal += this.calculateBusinessValuation(b);
      });
    }

    let stocksVal = 0;
    for (const [sym, st] of Object.entries(this.state.stocks)) {
      if (st.shares > 0 && this.stockPrices[sym]) {
        stocksVal += st.shares * this.stockPrices[sym];
      }
    }

    let cryptoVal = 0;
    for (const [sym, cr] of Object.entries(this.state.crypto)) {
      if (cr.amount > 0.00001 && this.cryptoPrices[sym]) {
        cryptoVal += cr.amount * this.cryptoPrices[sym];
      }
    }

    let propVal = 0;
    for (const [id, val] of Object.entries(this.state.properties)) {
      const prop = REAL_ESTATE_CATALOG.find(x => x.id === id);
      const count = typeof val === 'number' ? val : (val ? val.count : 0);
      if (prop && count > 0) {
        let singleVal = prop.price;
        if (typeof val === 'object') {
          if (val.furnished) singleVal += prop.furnitureCost;
          if (val.internet) singleVal += prop.internetCost;
        }
        propVal += singleVal * count;
      }
    }

    let luxVal = 0;
    for (const id of this.state.luxury) {
      const lux = LUXURY_CATALOG.find(x => x.id === id);
      if (lux) luxVal += lux.price;
    }

    const setEl = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.innerText = text;
    };

    setEl('home-val-cash', this.formatMoney(this.state.cash));
    setEl('home-val-biz', this.formatMoney(bizVal));
    setEl('home-val-stocks', this.formatMoney(stocksVal));
    setEl('home-val-crypto', this.formatMoney(cryptoVal));
    setEl('home-val-property', this.formatMoney(propVal));
    setEl('home-val-luxury', this.formatMoney(luxVal));

    // 2. Kartu Target Pangkat
    const rankCard = document.getElementById('home-rank-card');
    if (rankCard) {
      const curIndex = NET_WORTH_RANKS.findIndex(r => r.id === rank.id);
      const nextRank = curIndex < NET_WORTH_RANKS.length - 1 ? NET_WORTH_RANKS[curIndex + 1] : null;

      if (nextRank) {
        const span = nextRank.min - rank.min;
        const currentProgress = Math.max(0, netWorth - rank.min);
        const percent = Math.min(100, Math.floor((currentProgress / span) * 100));
        const needed = Math.max(0, nextRank.min - netWorth);

        rankCard.innerHTML = `
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-2xl">${rank.badge}</span>
              <div>
                <span class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Status Gelar Saat Ini</span>
                <h4 class="font-black text-white text-sm">${rank.title}</h4>
              </div>
            </div>
            <div class="text-right">
              <span class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Target Berikutnya</span>
              <div class="text-xs font-bold text-emerald-400">${nextRank.badge} ${nextRank.title}</div>
            </div>
          </div>

          <div class="space-y-1">
            <div class="flex justify-between text-[11px]">
              <span class="text-slate-400">Progres Kenaikan Pangkat:</span>
              <span class="font-bold text-white">${percent}% (Butuh ${this.formatCompact(needed)} lagi)</span>
            </div>
            <div class="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div class="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500" style="width: ${percent}%"></div>
            </div>
          </div>
        `;
      } else {
        rankCard.innerHTML = `
          <div class="flex items-center gap-3">
            <span class="text-3xl">👑</span>
            <div>
              <h4 class="font-black text-amber-300 text-sm">Gelar Tertinggi: ${rank.title}</h4>
              <p class="text-[11px] text-slate-400">Selamat! Anda telah menduduki puncak tertinggi oligarki keuangan dunia!</p>
            </div>
          </div>
        `;
      }
    }

    // 3. Render Widget Pajak (KPP & DJP)
    this.renderTaxWidget();
  },

  renderHeader() {
    const netWorth = this.calculateNetWorth();
    const hourly = this.calculateHourlyIncome();
    const rank = this.getCurrentRank();

    const nwEl = document.getElementById('header-networth');
    if (nwEl) nwEl.innerText = this.formatMoney(netWorth);

    const cashEl = document.getElementById('header-cash');
    if (cashEl) cashEl.innerText = this.formatMoney(this.state.cash);

    const hourlyEl = document.getElementById('header-hourly');
    if (hourlyEl) {
      const sign = hourly >= 0 ? '+' : '';
      hourlyEl.innerText = `${sign}${this.formatMoney(hourly)}/jam`;
      hourlyEl.className = `font-bold text-sm ${hourly >= 0 ? 'text-emerald-400' : 'text-rose-400'}`;
    }

    const rankBadge = document.getElementById('header-rank-badge');
    const rankTitle = document.getElementById('header-rank-title');
    if (rankBadge) rankBadge.innerText = rank.badge;
    if (rankTitle) rankTitle.innerText = rank.title;

    const timeEl = document.getElementById('header-game-time');
    if (timeEl) {
      const totalHours = Math.max(0, this.state.gameHours || 0);
      const days = Math.floor(totalHours / 24) + 1;
      const currentHour = Math.floor(totalHours % 24);
      const currentMinute = Math.floor((totalHours * 60) % 60);
      const timeStr = `${String(currentHour).padStart(2, '0')}:${String(currentMinute).padStart(2, '0')}`;
      timeEl.innerText = `Hari ${days}, ${timeStr}`;
    }

    ['1', '5', '60'].forEach(s => {
      const btn = document.getElementById(`speed-btn-${s}`);
      if (btn) {
        if (this.speed === parseInt(s)) {
          btn.className = 'px-2 py-0.5 text-xs font-bold rounded bg-emerald-500 text-slate-950 shadow-sm';
        } else {
          btn.className = 'px-2 py-0.5 text-xs font-semibold rounded bg-slate-800 text-slate-300 hover:bg-slate-700';
        }
      }
    });

    const clickValEl = document.getElementById('click-reward-val');
    if (clickValEl) {
      const reward = Math.round(GAME_CONFIG.STARTING_CLICK_REWARD * Math.pow(1.3, this.state.clickLevel - 1));
      clickValEl.innerText = `+${this.formatCompact(reward)} / klik`;
    }
  },

  renderOwnedBusinesses() {
    const container = document.getElementById('business-owned-list');
    const countEl = document.getElementById('biz-owned-count');
    const bizBanner = document.getElementById('biz-tax-banner');
    if (!container) return;

    const allBusinesses = this.state.businesses || [];
    const allGroups = this.state.businessGroups || [];
    if (countEl) countEl.innerText = `${allBusinesses.length} Bisnis Beroperasi`;

    // Render Groups Filter & Holding Summary Bar
    const groupsBar = document.getElementById('biz-groups-bar');
    if (groupsBar) {
      if (allGroups.length > 0) {
        const selectedId = this.selectedBusinessGroupId;
        const totalAll = allBusinesses.length;
        const ungroupedCount = allBusinesses.filter(b => !b.groupId).length;

        let holdingSummaryHtml = '';
        if (selectedId && selectedId !== 'ungrouped') {
          const activeGrp = allGroups.find(g => g.id === selectedId);
          if (activeGrp) {
            const members = allBusinesses.filter(b => b.groupId === activeGrp.id);
            const totalVal = members.reduce((sum, b) => sum + this.calculateBusinessValuation(b), 0);
            const totalRev = members.reduce((sum, b) => sum + this.calculateSingleBusinessRevenue(b), 0);
            const uniqueSectors = new Set(members.map(b => b.sectorId)).size;
            holdingSummaryHtml = `
              <div class="p-3 mb-2 rounded-2xl bg-gradient-to-r from-blue-900/30 to-indigo-950/40 border border-blue-500/30 space-y-1.5">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <span class="text-xl">${activeGrp.icon || '🏢'}</span>
                    <div>
                      <h4 class="font-black text-white text-xs">${activeGrp.name}</h4>
                      <span class="text-[10px] text-blue-300 font-medium">${members.length} Anak Perusahaan (${uniqueSectors} Sektor)</span>
                    </div>
                  </div>
                  <button onclick="game.clearGroupFilter()" class="text-[10px] px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white border border-slate-700">Tampilkan Semua</button>
                </div>
                <div class="grid grid-cols-2 gap-2 pt-1 border-t border-blue-500/20 text-[11px]">
                  <div>
                    <span class="text-[9px] text-slate-400 block">Valuasi Konsolidasi</span>
                    <span class="font-extrabold text-amber-300 font-mono">${this.formatMoney(totalVal)}</span>
                  </div>
                  <div>
                    <span class="text-[9px] text-slate-400 block">Dividen Konsolidasi</span>
                    <span class="font-bold text-emerald-400">+${this.formatCompact(totalRev)}/jam</span>
                  </div>
                </div>
                ${uniqueSectors >= 2 ? `
                  <div class="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-[10px] text-amber-300 flex items-center gap-1 font-semibold">
                    <span>🌟</span> Sinergi Konglomerat Aktif (Portofolio Multi-Sektor)
                  </div>
                ` : ''}
              </div>
            `;
          }
        }

        groupsBar.innerHTML = `
          ${holdingSummaryHtml}
          <div class="flex items-center gap-1.5 overflow-x-auto pb-1.5 no-scrollbar text-[11px]">
            <button onclick="game.clearGroupFilter()" class="btn-press px-2.5 py-1 rounded-xl whitespace-nowrap font-bold transition ${!selectedId ? 'bg-emerald-500 text-slate-950 shadow-sm' : 'bg-slate-900 text-slate-400 border border-slate-800'}">
              Semua (${totalAll})
            </button>
            ${allGroups.map(grp => {
              const count = allBusinesses.filter(b => b.groupId === grp.id).length;
              const isSel = selectedId === grp.id;
              return `
                <button onclick="game.filterByGroup('${grp.id}')" class="btn-press px-2.5 py-1 rounded-xl whitespace-nowrap font-bold flex items-center gap-1 transition ${isSel ? 'bg-emerald-500 text-slate-950 shadow-sm' : 'bg-slate-900 text-slate-400 border border-slate-800'}">
                  <span>${grp.icon || '🏢'}</span>
                  <span>${grp.name} (${count})</span>
                </button>
              `;
            }).join('')}
            ${ungroupedCount > 0 ? `
              <button onclick="game.filterByGroup('ungrouped')" class="btn-press px-2.5 py-1 rounded-xl whitespace-nowrap font-bold transition ${selectedId === 'ungrouped' ? 'bg-emerald-500 text-slate-950 shadow-sm' : 'bg-slate-900 text-slate-400 border border-slate-800'}">
                Mandiri (${ungroupedCount})
              </button>
            ` : ''}
          </div>
        `;
        groupsBar.classList.remove('hidden');
      } else {
        groupsBar.innerHTML = '';
        groupsBar.classList.add('hidden');
      }
    }

    // Filter daftar bisnis jika filter grup aktif
    let list = allBusinesses;
    if (this.selectedBusinessGroupId === 'ungrouped') {
      list = list.filter(b => !b.groupId);
    } else if (this.selectedBusinessGroupId) {
      list = list.filter(b => b.groupId === this.selectedBusinessGroupId);
    }

    // Render Tax Banner di Tab Bisnis
    if (bizBanner && this.state.businesses) {
      let totalUnpaid = 0;
      let suspendedCount = 0;
      let earliestDeadline = null;
      allBusinesses.forEach(b => {
        const t = this.getBusinessTax(b);
        if (t.unpaid > 0) {
          totalUnpaid += t.unpaid;
          if (t.suspended) suspendedCount++;
          if (t.deadline && (!earliestDeadline || t.deadline < earliestDeadline)) {
            earliestDeadline = t.deadline;
          }
        }
      });

      if (suspendedCount > 0) {
        bizBanner.className = 'mb-3.5 p-3.5 rounded-2xl bg-rose-500/10 border tax-suspended-glow border-rose-500 text-xs shadow-lg space-y-2';
        bizBanner.innerHTML = `
          <div class="flex items-center justify-between text-rose-400 font-black">
            <span class="flex items-center gap-1.5">🚨 ${suspendedCount} BISNIS DIBEKUKAN OLEH KANTOR PAJAK (DJP)</span>
            <span class="text-[10px] px-2 py-0.5 rounded bg-rose-500 text-slate-950 font-black">SANKSI DJP</span>
          </div>
          <p class="text-[11px] text-slate-300">
            Anda memiliki tunggakan pajak bisnis sebesar <strong class="text-rose-400">${this.formatMoney(totalUnpaid)}</strong> yang telah melewati batas 72 jam dunia nyata. Seluruh arus kas masuk bisnis yang menunggak dihentikan sampai dilunasi!
          </p>
          <button onclick="game.payTax('business')" class="btn-press w-full py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-black text-xs shadow-md shadow-rose-500/20 flex items-center justify-center gap-1.5">
            <span>💳 Lunasi Seluruh Pajak Bisnis (${this.formatMoney(totalUnpaid)})</span>
          </button>
        `;
        bizBanner.classList.remove('hidden');
      } else if (totalUnpaid > 0) {
        const remSec = earliestDeadline ? Math.max(0, Math.ceil((earliestDeadline - Date.now()) / 1000)) : 0;
        const hours = Math.floor(remSec / 3600);
        const mins = Math.floor((remSec % 3600) / 60);
        const secs = remSec % 60;
        const timeStr = hours > 0 ? `${hours}j ${mins}m` : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        bizBanner.className = 'mb-3.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/40 text-xs shadow-md space-y-2';
        bizBanner.innerHTML = `
          <div class="flex items-center justify-between text-amber-300 font-bold">
            <span class="flex items-center gap-1.5">⏳ Tagihan SPT Pajak Mandiri Bisnis Berjalan</span>
            <span class="font-mono text-amber-400 font-bold" data-tax-timer="${earliestDeadline || 0}">${timeStr}</span>
          </div>
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-slate-300">Total Pajak Bisnis Terhutang (5%): <strong class="text-amber-300">${this.formatMoney(totalUnpaid)}</strong></span>
            <button onclick="game.payTax('business')" class="btn-press px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-sm">
              Bayar Semua Pajak
            </button>
          </div>
        `;
        bizBanner.classList.remove('hidden');
      } else {
        bizBanner.className = 'hidden mb-3';
        bizBanner.innerHTML = '';
      }
    }

    if (list.length === 0) {
      if (this.selectedBusinessGroupId) {
        container.innerHTML = `
          <div class="glass-panel p-6 rounded-2xl border border-slate-800 text-center space-y-3">
            <div class="text-4xl">🏢</div>
            <h3 class="font-bold text-white text-sm">Tidak Ada Bisnis di Kategori Ini</h3>
            <p class="text-xs text-slate-400">Belum ada anak perusahaan yang dimasukkan ke dalam grup ini.</p>
            <button onclick="game.clearGroupFilter()" class="btn-press px-4 py-2 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs">
              Tampilkan Semua Bisnis
            </button>
          </div>
        `;
      } else {
        container.innerHTML = `
          <div class="glass-panel p-6 rounded-2xl border border-slate-800 text-center space-y-3">
            <div class="text-4xl">🏢</div>
            <h3 class="font-bold text-white text-sm">Belum Ada Bisnis yang Dibuka</h3>
            <p class="text-xs text-slate-400">Anda belum mendirikan perusahaan apa pun. Klik tombol di bawah untuk memilih sektor usaha pertama Anda!</p>
            <button onclick="game.showBusinessCatalog()" class="btn-press px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/20">
              + Buka Bisnis Pertama Anda
            </button>
          </div>
        `;
      }
      return;
    }

    let html = '';
    list.forEach(biz => {
      const sector = BUSINESS_SECTORS.find(s => s.sectorId === biz.sectorId);
      const rawRev = this.calculateSingleBusinessRevenue(biz);
      const isTech = sector.isTech || biz.sectorId === 'tech';
      const isAirline = sector.isAirline || biz.sectorId === 'airline';
      const isOil = sector.isOil || biz.sectorId === 'oil';
      const isMining = sector.isMining || biz.sectorId === 'mining';
      const bizTax = this.getBusinessTax(biz);
      const isBizSuspended = !!bizTax.suspended;
      const bizValuation = this.calculateBusinessValuation(biz);
      const allTimeEarn = biz.allTimeEarnings || 0;
      let airlineStats = null;
      if (isAirline) {
        airlineStats = this.getAirlineOperatingStats(biz);
      }

      let revText = '';
      if (isBizSuspended) {
        revText = 'Rp 0/jam (Disuspend)';
      } else if (isTech) {
        revText = rawRev < 0 ? `-${this.formatCompact(Math.abs(rawRev))}/j (Gaji)` : 'Honor Proyek';
      } else if (isAirline && airlineStats) {
        if (airlineStats.operatingRoutesCount > 0 && airlineStats.grossRevenue > 0) {
          revText = `+${this.formatCompact(airlineStats.grossRevenue)}/j (Tiket)`;
        } else if (airlineStats.groundedPlanesCount > 0 || airlineStats.inMaintenancePlanesCount > 0) {
          revText = '<span class="text-rose-400 font-bold">0/j (Maintenance/Grounded)</span>';
        } else {
          revText = '<span class="text-amber-400 font-bold">0/j (Belum Terbang)</span>';
        }
      } else {
        revText = `${rawRev >= 0 ? '+' : ''}${this.formatCompact(rawRev)}/jam`;
      }

      let statusInfo = '';
      if (sector.isFleet) {
        const totalVeh = (biz.vehicles || []).length;
        statusInfo = `Armada: ${totalVeh}/${biz.parkingCapacity || 10} Kendaraan`;
      } else if (sector.isLogistics) {
        const totalTrucks = (biz.trucks || []).length;
        const totalTenants = (biz.tenants || []).length;
        const maxWare = Math.min(10, Math.max(1, biz.warehouseCapacity || biz.warehouseLevel || 1));
        statusInfo = `${totalTrucks} Truk • ${totalTenants}/${maxWare} Mitra Gudang (Lvl ${biz.warehouseLevel || 1})`;
      } else if (isTech) {
        const totalEmpl = this.getTechTotalEmployees(biz);
        const salaries = this.getTechHourlySalaries(biz);
        statusInfo = `${totalEmpl}/${biz.workstations || 15} Karyawan • Gaji: -${this.formatCompact(salaries)}/j`;
      } else if (isAirline && airlineStats) {
        const intlTag = airlineStats.internationalLicense ? ` • 🌍 Intl ${airlineStats.intlOperatingCount}` : '';
        statusInfo = `${airlineStats.operatingPlanesCount}/${airlineStats.totalPlanes} Pesawat • ${airlineStats.unlockedContinentsCount}/${airlineStats.totalContinentsCount || 7} Benua • ${airlineStats.launchedAirportsCount}/${airlineStats.rentedAirportsCount} Rute${intlTag}`;
      } else if (isOil) {
        const oilStats = this.getOilProductionStats(biz);
        const signedContracts = (biz.contracts || []).length;
        statusInfo = `Produksi: ${this.formatCompact(oilStats.totalOilBblPerHour)} Bbl • ${this.formatCompact(oilStats.totalGasBoePerHour)} BOE • ${signedContracts} Kontrak`;
      } else if (isMining) {
        const miningStats = this.getMiningProductionStats(biz);
        const signedContracts = (biz.contracts || []).length;
        statusInfo = `Produksi: ${this.formatCompact(miningStats.totalNickelTonPerHour)} Ton • ${this.formatCompact(miningStats.totalGoldKgPerHour)} Kg • ${signedContracts} Kontrak`;
      } else if (sector.isBank) {
        const custDep = this.getBankCustomerDeposits(biz);
        const reqDep = this.getBankRequiredCustomerDeposits(biz.level);
        const growthRate = this.getBankDepositGrowthRate(biz);
        const secTag = biz.securities?.active ? ` • 📊 Sekuritas Lvl ${biz.securities.level || 1}` : '';
        const dpkRateTag = custDep >= reqDep ? ' (Mentok)' : ` (+${this.formatCompact(growthRate)}/j)`;
        statusInfo = `Brankas: ${this.formatCompact(biz.vault || 0)} • DPK: ${this.formatCompact(custDep)}${dpkRateTag}${secTag}`;
      } else if (sector.isHedgeFund || biz.sectorId === 'hedge_fund') {
        const hf = this.calculateHedgeFundProfit(biz);
        statusInfo = `${hf.strategy.icon} AUM: ${this.formatCompact(hf.totalAum)} • Level ${biz.level}`;
      } else if (biz.sectorId === 'restaurant') {
        const sub = sector.subtypes.find(st => st.id === biz.subTypeId) || sector.subtypes[0];
        statusInfo = `${sub.icon || '🍽️'} ${sub.name} • Level ${biz.level}`;
      } else if (biz.sectorId === 'fashion') {
        const stage = FASHION_STAGES[Math.min(biz.level, FASHION_STAGES.length) - 1];
        statusInfo = `Tahap: ${stage.title}`;
      } else if (biz.sectorId === 'hotel') {
        const stage = HOTEL_STAGES[Math.min(biz.level, HOTEL_STAGES.length) - 1];
        const baseStars = biz.stars || (biz.subTypeId === 'hotel_luxury' ? 5 : (biz.subTypeId === 'hotel_business' ? 3 : 2));
        const curStars = Math.min(5, baseStars + (stage ? stage.starBonus : 0));
        statusInfo = `${'⭐'.repeat(curStars)} Hotel Bintang ${curStars} • ${stage.name}`;
      } else {
        statusInfo = `Tingkat Level ${biz.level}`;
      }

      const upCost = this.getBusinessUpgradeCost(biz);
      const isBank = biz.sectorId === 'bank';
      const isHedgeFund = biz.sectorId === 'hedge_fund';
      let bankReqMet = true;
      if (isBank) {
        const custDep = this.getBankCustomerDeposits(biz);
        const reqDep = this.getBankRequiredCustomerDeposits(biz.level);
        bankReqMet = custDep >= reqDep;
      }
      let hfReqMet = true;
      if (isHedgeFund) {
        const totalAum = (biz.ownCapital || 0) + (biz.investorAum || 0);
        const reqAum = this.getHedgeFundRequiredAum(biz.level);
        hfReqMet = totalAum >= reqAum;
      }

      html += `
        <div class="glass-panel rounded-2xl border ${isBizSuspended ? 'tax-suspended-glow border-rose-500/80 bg-rose-950/10' : 'border-emerald-500/40 bg-gradient-to-b from-emerald-500/5 to-transparent'} overflow-hidden card-transition mb-3.5 shadow-lg">
          <div class="relative h-28 w-full bg-slate-800 overflow-hidden">
            <img src="${sector.image}" alt="${biz.name}" class="w-full h-full object-cover hover:scale-105 transition duration-500" onerror="this.style.display='none'">
            <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent"></div>
            
            <div class="absolute top-2 left-2 flex items-center gap-1.5 flex-wrap max-w-[80%]">
              <div class="flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/80 backdrop-blur-md border border-slate-700/60 text-[10px] font-semibold text-slate-300 max-w-[150px] truncate">
                <span class="text-xs">${sector.icon}</span>
                <span class="truncate">${sector.name}</span>
              </div>
              ${biz.groupId ? `
                <div class="px-2 py-0.5 rounded-full bg-blue-500/80 backdrop-blur-md border border-blue-400/60 text-[10px] font-bold text-slate-950 max-w-[140px] truncate">
                  🏢 ${(allGroups.find(g => g.id === biz.groupId) || {}).name || 'Holding'}
                </div>
              ` : ''}
            </div>

            <div class="absolute top-2 right-2">
              ${isBizSuspended ? `
                <span class="px-2 py-0.5 rounded-full bg-rose-500 text-slate-950 font-black shadow-md shadow-rose-500/20 text-[10px] tax-warning-pulse whitespace-nowrap">
                  ⚠️ Dibekukan DJP
                </span>
              ` : `
                <span class="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-black shadow-md shadow-emerald-500/20 text-[10px] whitespace-nowrap">
                  Aktif
                </span>
              `}
            </div>

            <div class="absolute bottom-2 left-3 right-3 flex items-end justify-between gap-2">
              <div class="min-w-0 flex-1 pr-1">
                <h3 class="font-black text-white text-sm sm:text-base leading-tight drop-shadow-md truncate">${biz.name}</h3>
                <span class="text-[10px] text-slate-300 font-medium truncate block">${statusInfo}</span>
              </div>
              <span class="text-[11px] font-black shrink-0 ${isBizSuspended ? 'text-rose-400 border-rose-500/50' : (rawRev < 0 ? 'text-rose-400 border-slate-800' : 'text-emerald-400 border-slate-800')} bg-slate-950/90 px-2 py-0.5 rounded-lg border whitespace-nowrap">
                ${revText}
              </span>
            </div>
          </div>

          <!-- Valuasi & Laba Bersih All-Time -->
          <div class="px-3 pt-2.5 pb-1 grid grid-cols-2 gap-2 text-xs">
            <div class="p-2 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col justify-between">
              <span class="text-[10px] text-slate-400 flex items-center gap-1 font-medium">🏛️ Valuasi Bisnis</span>
              <span class="text-xs font-black text-amber-300 font-mono mt-0.5">${this.formatMoney(bizValuation)}</span>
            </div>
            <div class="p-2 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col justify-between">
              <span class="text-[10px] text-slate-400 flex items-center gap-1 font-medium">📊 Laba All-Time</span>
              <span class="text-xs font-black ${allTimeEarn >= 0 ? 'text-emerald-400' : 'text-rose-400'} font-mono mt-0.5">
                ${allTimeEarn >= 0 ? '+' : ''}${this.formatMoney(allTimeEarn)}
              </span>
            </div>
          </div>

          <!-- Per-Business Tax Alert jika ada tagihan -->
          ${bizTax.unpaid > 0 ? `
            <div class="mx-3 my-1.5 p-2 rounded-xl ${bizTax.suspended ? 'bg-rose-500/10 border border-rose-500/40 text-rose-300' : 'bg-amber-500/10 border border-amber-500/30 text-amber-300'} flex items-center justify-between text-[11px]">
              <div class="min-w-0 pr-2">
                <span class="font-bold flex items-center gap-1">
                  ${bizTax.suspended ? '🚨 Operasional Dibekukan' : '⏳ SPT Pajak Mandiri (5%)'}
                </span>
                <span class="text-[10px] text-slate-300 block truncate">
                  Terhutang: <strong class="${bizTax.suspended ? 'text-rose-400' : 'text-amber-300'}">${this.formatMoney(bizTax.unpaid)}</strong>
                  ${!bizTax.suspended && bizTax.deadline ? ` • Sisa: <span class="font-mono text-amber-400" data-tax-timer="${bizTax.deadline}">...</span>` : ''}
                </span>
              </div>
              <button onclick="game.payBusinessTax('${biz.instanceId}')" class="btn-press px-2.5 py-1 rounded-lg ${bizTax.suspended ? 'bg-rose-500 text-slate-950 font-black' : 'bg-amber-500 text-slate-950 font-bold'} text-[11px] shrink-0">
                Bayar Pajak
              </button>
            </div>
          ` : ''}

          ${biz.upgradeInProgress ? `
            <div class="px-3 pt-2">
              <div class="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-[11px] mb-1">
                <span class="text-amber-300 font-bold flex items-center gap-1">
                  <span class="upgrade-pulsing-badge">🏗️</span> Sedang Ekspansi ke Lvl ${biz.upgradeTargetLevel}
                </span>
                <span class="font-mono font-bold text-amber-400" data-biz-timer="${biz.upgradeEndTime}">...</span>
              </div>
              <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div class="h-full bg-amber-400 progress-striped rounded-full" data-biz-progress data-biz-start="${biz.upgradeStartTime}" data-biz-end="${biz.upgradeEndTime}"></div>
              </div>
            </div>
          ` : ''}

          ${isBank && biz.securities && (biz.securities.foundingInProgress || biz.securities.upgradeInProgress) ? (() => {
            const prog = biz.securities.foundingInProgress || biz.securities.upgradeInProgress;
            const label = biz.securities.foundingInProgress
              ? 'Perizinan Anak Usaha Sekuritas (OJK)'
              : `Ekspansi Sekuritas ke Lvl ${prog.targetLevel}`;
            return `
              <div class="px-3 pt-2">
                <div class="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-between text-[11px] mb-1">
                  <span class="text-indigo-300 font-bold flex items-center gap-1">
                    <span class="upgrade-pulsing-badge">📊</span> ${label}
                  </span>
                  <span class="font-mono font-bold text-indigo-400" data-biz-timer="${prog.endTime}">...</span>
                </div>
                <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div class="h-full bg-indigo-400 progress-striped rounded-full" data-biz-progress data-biz-start="${prog.startTime}" data-biz-end="${prog.endTime}"></div>
                </div>
              </div>
            `;
          })() : ''}

          ${biz.garageUpgradeInProgress ? `
            <div class="px-3 pt-2">
              <div class="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-[11px] mb-1">
                <span class="text-amber-300 font-bold flex items-center gap-1">
                  <span class="upgrade-pulsing-badge">🏗️</span> Perluasan Garasi (+${biz.garageUpgradeAddedSlots || 5} Slot ke ${biz.garageUpgradeTargetCapacity})
                </span>
                <span class="font-mono font-bold text-amber-400" data-biz-timer="${biz.garageUpgradeEndTime}">...</span>
              </div>
              <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div class="h-full bg-amber-400 progress-striped rounded-full" data-biz-progress data-biz-start="${biz.garageUpgradeStartTime}" data-biz-end="${biz.garageUpgradeEndTime}"></div>
              </div>
            </div>
          ` : ''}

          ${biz.warehouseUpgradeInProgress ? `
            <div class="px-3 pt-2">
              <div class="p-2 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-between text-[11px] mb-1">
                <span class="text-blue-300 font-bold flex items-center gap-1">
                  <span class="upgrade-pulsing-badge">🏗️</span> Ekspansi Gudang ke Lvl ${biz.warehouseUpgradeTargetLevel} (+1 Slot Mitra)
                </span>
                <span class="font-mono font-bold text-blue-400" data-biz-timer="${biz.warehouseUpgradeEndTime}">...</span>
              </div>
              <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div class="h-full bg-blue-400 progress-striped rounded-full" data-biz-progress data-biz-start="${biz.warehouseUpgradeStartTime}" data-biz-end="${biz.warehouseUpgradeEndTime}"></div>
              </div>
            </div>
          ` : ''}

          ${biz.officeUpgradeInProgress ? `
            <div class="px-3 pt-2">
              <div class="p-2 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-between text-[11px] mb-1">
                <span class="text-blue-300 font-bold flex items-center gap-1">
                  <span class="upgrade-pulsing-badge">🏗️</span> Renovasi Kantor (+${biz.officeUpgradeAddedWorkstations || 15} Workstation)
                </span>
                <span class="font-mono font-bold text-blue-400" data-biz-timer="${biz.officeUpgradeEndTime}">...</span>
              </div>
              <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div class="h-full bg-blue-400 progress-striped rounded-full" data-biz-progress data-biz-start="${biz.officeUpgradeStartTime}" data-biz-end="${biz.officeUpgradeEndTime}"></div>
              </div>
            </div>
          ` : ''}

          ${biz.activeProject ? `
            <div class="px-3 pt-2">
              <div class="p-2 rounded-xl ${biz.activeProject.completed ? 'bg-emerald-500/10 border border-emerald-500/40' : 'bg-purple-500/10 border border-purple-500/30'} flex items-center justify-between text-[11px] mb-1">
                <span class="${biz.activeProject.completed ? 'text-emerald-300 font-bold' : 'text-purple-300 font-semibold'} flex items-center gap-1">
                  <span>${biz.activeProject.completed ? '🎉' : '⏱️'}</span>
                  <span class="truncate max-w-[190px]">${this.getProjectName(biz.activeProject.projectId)}</span>
                </span>
                ${biz.activeProject.completed ? `
                  <span class="px-2 py-0.5 rounded-md bg-emerald-500 text-slate-950 font-black text-[10px]">Siap Diklaim</span>
                ` : `
                  <span class="font-mono font-bold text-purple-400" data-biz-timer="${biz.activeProject.endTime}">...</span>
                `}
              </div>
              ${!biz.activeProject.completed ? `
                <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div class="h-full bg-purple-400 progress-striped rounded-full" data-biz-progress data-biz-start="${biz.activeProject.startTime}" data-biz-end="${biz.activeProject.endTime}"></div>
                </div>
              ` : ''}
            </div>
          ` : ''}

          ${isAirline && biz.airportSignings && Object.keys(biz.airportSignings).length > 0 ? (() => {
            const firstSign = Object.values(biz.airportSignings)[0];
            const ap = typeof AIRLINE_AIRPORTS_CATALOG !== 'undefined' ? AIRLINE_AIRPORTS_CATALOG.find(a => a.id === firstSign.airportId) : null;
            const totalSign = Object.keys(biz.airportSignings).length;
            return `
              <div class="px-3 pt-2">
                <div class="p-2 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-between text-[11px] mb-1">
                  <span class="text-blue-300 font-bold flex items-center gap-1">
                    <span class="upgrade-pulsing-badge">📝</span> Contract Signing: ${ap ? `${ap.code} (${ap.city})` : firstSign.airportId}${totalSign > 1 ? ` (+${totalSign - 1})` : ''}
                  </span>
                  <span class="font-mono font-bold text-blue-400" data-biz-timer="${firstSign.endTime}">...</span>
                </div>
                <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div class="h-full bg-gradient-to-r from-blue-500 to-indigo-500 progress-striped rounded-full" data-biz-progress data-biz-start="${firstSign.startTime}" data-biz-end="${firstSign.endTime}"></div>
                </div>
              </div>
            `;
          })() : ''}

          ${isAirline && Array.isArray(biz.planes) && biz.planes.some(p => p.maintenanceInProgress) ? (() => {
            const mPlane = biz.planes.find(p => p.maintenanceInProgress);
            const prog = mPlane.maintenanceInProgress;
            const mod = typeof AIRLINE_AIRCRAFT_CATALOG !== 'undefined' ? AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === mPlane.modelId) : null;
            return `
              <div class="px-3 pt-2">
                <div class="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-[11px] mb-1">
                  <span class="text-amber-300 font-bold flex items-center gap-1">
                    <span class="upgrade-pulsing-badge">🔧</span> Maintenance: ${mod ? mod.name : 'Pesawat'}
                  </span>
                  <span class="font-mono font-bold text-amber-400" data-biz-timer="${prog.endTime}">...</span>
                </div>
                <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div class="h-full bg-amber-400 progress-striped rounded-full" data-biz-progress data-biz-start="${prog.startTime}" data-biz-end="${prog.endTime}"></div>
                </div>
              </div>
            `;
          })() : ''}

          ${biz.contractSigningInProgress ? `
            <div class="px-3 pt-2">
              <div class="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-[11px] mb-1">
                <span class="text-amber-300 font-bold flex items-center gap-1">
                  <span class="upgrade-pulsing-badge">📜</span> Negosiasi Kontrak Pasokan...
                </span>
                <span class="font-mono font-bold text-amber-400" data-biz-timer="${biz.contractSigningInProgress.endTime}">...</span>
              </div>
              <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div class="h-full bg-gradient-to-r from-amber-500 to-yellow-400 progress-striped rounded-full" data-biz-progress data-biz-start="${biz.contractSigningInProgress.startTime}" data-biz-end="${biz.contractSigningInProgress.endTime}"></div>
              </div>
            </div>
          ` : ''}

          <div class="p-3 pt-2.5 flex items-center justify-between gap-2">
            <button onclick="game.showBusinessDetail('${biz.instanceId}')" class="btn-press flex-1 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm">
              <span>⚙️ Detail & Kelola</span>
            </button>
            ${biz.upgradeInProgress ? `
              <button disabled class="px-3.5 py-2 rounded-xl bg-slate-800/60 text-slate-500 border border-slate-800 text-xs font-bold cursor-not-allowed">
                ⏳ Pengerjaan
              </button>
            ` : (biz.sectorId === 'taxi' || biz.sectorId === 'logistics' || biz.sectorId === 'tech' || biz.sectorId === 'airline' || isOil || isMining ? `
              <div class="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 text-xs font-medium flex items-center gap-1">
                <span>${
                  biz.sectorId === 'taxi' ? '🚖 ' + (biz.vehicles ? biz.vehicles.length : 0) + ' Armada' :
                  (biz.sectorId === 'logistics' ? '🚚 ' + (biz.trucks ? biz.trucks.length : 0) + ' Truk' :
                  (biz.sectorId === 'tech' ? '💻 ' + (biz.activeProject ? (biz.activeProject.completed ? '🎉 Klaim Proyek' : '⏱️ Pengerjaan') : 'Proyek & Tim') :
                  (biz.sectorId === 'airline' ? '✈️ ' + (airlineStats ? `${airlineStats.operatingPlanesCount}/${airlineStats.totalPlanes} Pesawat` : 'Rute & Armada') :
                  (isOil ? '🛢️ ' + ((biz.contracts || []).length) + ' Kontrak Migas' :
                  '⛏️ ' + ((biz.contracts || []).length) + ' Kontrak Tambang'))))
                }</span>
              </div>
            ` : (biz.sectorId === 'fashion' && biz.level >= FASHION_STAGES.length ? `
              <button disabled class="px-3.5 py-2 rounded-xl bg-slate-800/60 text-amber-300/80 border border-slate-800 text-xs font-bold cursor-default">
                👑 Max Lvl
              </button>
            ` : (biz.sectorId === 'hotel' && biz.level >= HOTEL_STAGES.length ? `
              <button disabled class="px-3.5 py-2 rounded-xl bg-slate-800/60 text-amber-300/80 border border-slate-800 text-xs font-bold cursor-default">
                👑 Max Bintang 5
              </button>
            ` : `
              <button onclick="game.upgradeBusinessLevel('${biz.instanceId}')" class="btn-press px-3.5 py-2 rounded-xl ${
                (isBank && !bankReqMet) || (isHedgeFund && !hfReqMet)
                  ? 'bg-slate-900 hover:bg-slate-800 text-amber-400 border border-amber-500/40'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
              } font-bold text-xs flex items-center gap-1 shadow-sm">
                <span>${(isBank && !bankReqMet) || (isHedgeFund && !hfReqMet) ? '🔒 ' : ''}Upgrade (${this.formatCompact(upCost)})</span>
              </button>
            `)))}
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  },

  renderBusinessCatalog() {
    const container = document.getElementById('business-catalog-list');
    if (!container) return;

    let html = '';
    BUSINESS_SECTORS.forEach(sec => {
      let priceText = '';
      if (sec.hasSubtypes) {
        priceText = `Mulai ${this.formatCompact(sec.subtypes[0].cost)}`;
      } else {
        priceText = this.formatCompact(sec.baseCost || 0);
      }

      const canAfford = this.state.cash >= (sec.hasSubtypes ? sec.subtypes[0].cost : (sec.baseCost || 0));

      html += `
        <div class="glass-panel rounded-2xl border border-slate-800 overflow-hidden card-transition mb-3.5 shadow-lg">
          <div class="relative h-28 w-full bg-slate-800 overflow-hidden">
            <img src="${sec.image}" alt="${sec.name}" class="w-full h-full object-cover hover:scale-105 transition duration-500" onerror="this.style.display='none'">
            <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent"></div>
            
            <div class="absolute top-2 left-2 flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-950/80 backdrop-blur-md border border-slate-700/60 text-[11px] font-semibold text-slate-300">
              <span class="text-sm">${sec.icon}</span>
              <span>Sektor Baru</span>
            </div>

            <div class="absolute bottom-2 left-3 right-3">
              <h3 class="font-black text-white text-base leading-tight drop-shadow-md">${sec.name}</h3>
            </div>
          </div>

          <div class="p-3">
            <p class="text-xs text-slate-400 leading-relaxed mb-3">${sec.desc}</p>

            <div class="pt-2 border-t border-slate-800 flex items-center justify-between">
              <div>
                <span class="text-slate-400 text-[11px] block">Biaya Modal Awal:</span>
                <span class="font-extrabold text-white text-xs">${priceText}</span>
              </div>

              <button onclick="game.openFoundBusinessModal('${sec.sectorId}')" class="btn-press px-4 py-2 rounded-xl text-xs font-black transition ${
                canAfford
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
                  : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700'
              }">
                Pilih Sektor Ini →
              </button>
            </div>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  },

  renderBusinessDetail(instanceId) {
    const container = document.getElementById('biz-view-detail');
    if (!container) return;

    const biz = this.state.businesses.find(b => b.instanceId === instanceId);
    if (!biz) {
      this.showOwnedBusinesses();
      return;
    }

    const sector = BUSINESS_SECTORS.find(s => s.sectorId === biz.sectorId);
    const hourlyRev = this.calculateSingleBusinessRevenue(biz);
    const bizTax = this.getBusinessTax(biz);
    const bizValuation = this.calculateBusinessValuation(biz);
    const allTimeEarn = biz.allTimeEarnings || 0;

    let specificSectionHtml = '';

    // DETAIL: TAKSI & OJOL FLEET
    if (sector.isFleet) {
      if (!['active', 'buy'].includes(this.detailSubTab)) {
        this.detailSubTab = 'active';
      }

      const vehicles = biz.vehicles || [];
      const currentPark = vehicles.length;
      const maxPark = biz.parkingCapacity || 10;
      const isParkFull = currentPark >= maxPark;
      const isGarageUpgrading = !!biz.garageUpgradeInProgress;
      const garageDurationSec = this.getGarageUpgradeDuration(biz);

      const vehicleCards = vehicles.map(v => {
        const cat = TAXI_FLEET_VEHICLES.find(x => x.id === v.modelId);
        if (!cat) return '';
        const kmPercent = Math.min(100, Math.round((v.km / cat.maxKm) * 100));
        const scrapVal = Math.round(cat.cost * 0.35 * Math.max(0.2, 1 - (v.km / cat.maxKm)));

        return `
          <div class="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2 mb-2.5">
            <div class="flex items-center justify-between gap-2.5">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-14 h-12 rounded-xl bg-slate-800 overflow-hidden flex-shrink-0 border border-slate-700/60 relative">
                  <img src="${cat.image}" alt="${cat.name}" class="w-full h-full object-cover" onerror="this.style.display='none'">
                  <span class="absolute bottom-0.5 right-0.5 text-xs">${cat.icon}</span>
                </div>
                <div class="min-w-0">
                  <div class="font-bold text-white text-xs truncate">${cat.name}</div>
                  <div class="text-[10px] text-slate-400">${cat.type}</div>
                  <div class="text-[11px] text-emerald-400 font-semibold">
                    +${this.formatCompact(cat.revenue)}/jam
                  </div>
                </div>
              </div>

              <div class="text-right shrink-0">
                <span class="text-xs font-mono font-bold text-slate-300">
                  ${Math.floor(v.km).toLocaleString()} / ${cat.maxKm.toLocaleString()} KM
                </span>
                <div class="text-[10px] text-slate-400">Sisa Umur: ${Math.max(0, 100 - kmPercent)}%</div>
              </div>
            </div>

            <!-- KM Progress Bar -->
            <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div class="h-full ${kmPercent > 80 ? 'bg-amber-400' : 'bg-emerald-400'} transition-all" style="width: ${kmPercent}%"></div>
            </div>

            <div class="flex justify-end items-center pt-1 border-t border-slate-800/60 text-xs">
              <button onclick="game.sellTaxiVehicle('${biz.instanceId}', '${v.id}')" class="btn-press px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-900/40 text-slate-300 hover:text-rose-300 border border-slate-700 text-[11px] font-bold">
                Jual Bekas (${this.formatCompact(scrapVal)})
              </button>
            </div>
          </div>
        `;
      }).join('');

      const showroomCards = TAXI_FLEET_VEHICLES.map(cat => {
        const canBuy = this.state.cash >= cat.cost && !isParkFull;
        return `
          <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between mb-2.5 gap-2.5">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-16 h-14 rounded-xl bg-slate-800 overflow-hidden flex-shrink-0 border border-slate-700/60 relative">
                <img src="${cat.image}" alt="${cat.name}" class="w-full h-full object-cover" onerror="this.style.display='none'">
                <span class="absolute bottom-0.5 right-0.5 text-xs">${cat.icon}</span>
              </div>
              <div class="min-w-0">
                <div class="font-bold text-white text-xs truncate">${cat.name}</div>
                <div class="text-[10px] text-slate-400">${cat.type}</div>
                <div class="text-[11px] text-emerald-400 font-semibold">+${this.formatCompact(cat.revenue)}/jam • Max ${cat.maxKm.toLocaleString()} KM</div>
              </div>
            </div>

            <button onclick="game.buyTaxiVehicle('${biz.instanceId}', '${cat.id}')" class="btn-press px-3.5 py-1.5 rounded-xl font-black text-xs shrink-0 ${
              canBuy
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-slate-800 text-slate-400 border border-slate-700'
            }">
              Beli (${this.formatCompact(cat.cost)})
            </button>
          </div>
        `;
      }).join('');

      let fleetTabContent = '';
      if (this.detailSubTab === 'active') {
        fleetTabContent = `
          <!-- Parking Space Status with Real-World Timer -->
          <div class="p-3.5 rounded-xl bg-slate-950 border ${isGarageUpgrading ? 'border-amber-500/50 bg-amber-500/5' : 'border-slate-800'} mb-3 space-y-2">
            <div class="flex items-center justify-between">
              <div>
                <div class="text-[11px] text-slate-400">Kapasitas Lahan Parkiran Armada:</div>
                <div class="font-bold text-white text-sm">${currentPark} / ${maxPark} Kendaraan Terisi</div>
              </div>
              ${isGarageUpgrading ? `
                <button disabled class="px-3 py-1.5 rounded-xl bg-slate-800/80 text-amber-300 border border-amber-500/30 text-xs font-bold cursor-not-allowed">
                  ⏳ Sedang Diperluas...
                </button>
              ` : `
                <button onclick="game.upgradeParkingCapacity('${biz.instanceId}')" class="btn-press px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1 shadow-sm">
                  <span>+ Perluas Parkir (5 Slot) - Rp 35 Jt [⏱️ ${this.formatDuration(garageDurationSec)}]</span>
                </button>
              `}
            </div>
            ${isGarageUpgrading ? `
              <div class="pt-1.5 border-t border-slate-800/60">
                <div class="flex items-center justify-between text-[11px] mb-1">
                  <span class="text-amber-300 font-bold flex items-center gap-1">
                    <span class="upgrade-pulsing-badge">🏗️</span> Konstruksi ke ${biz.garageUpgradeTargetCapacity} Slot
                  </span>
                  <span class="font-mono font-bold text-amber-400" data-biz-timer="${biz.garageUpgradeEndTime}">...</span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="h-full bg-amber-400 progress-striped rounded-full" data-biz-progress data-biz-start="${biz.garageUpgradeStartTime}" data-biz-end="${biz.garageUpgradeEndTime}"></div>
                </div>
              </div>
            ` : ''}
          </div>

          <!-- Active Fleet List -->
          <div>
            ${vehicles.length > 0 ? vehicleCards : `
              <div class="glass-panel p-6 rounded-2xl border border-slate-800 text-center space-y-2.5">
                <div class="text-3xl">🚖</div>
                <div class="font-bold text-white text-xs">Belum Ada Armada yang Beroperasi</div>
                <p class="text-[11px] text-slate-400">Armada Anda kosong. Buka tab Pembelian Armada untuk memilih jenis mobil atau motor favorit Anda!</p>
                <button onclick="game.setDetailSubTab('buy')" class="btn-press px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/20">
                  🛒 Ke Showroom Armada
                </button>
              </div>
            `}
          </div>
        `;
      } else {
        fleetTabContent = `
          <!-- Parking Alert / Status -->
          <div class="p-3.5 rounded-xl bg-slate-950 border ${isGarageUpgrading ? 'border-amber-500/50 bg-amber-500/5' : (isParkFull ? 'border-amber-500/40 bg-amber-500/5' : 'border-slate-800')} mb-3 space-y-2">
            <div class="flex items-center justify-between">
              <div>
                <div class="text-[11px] ${isParkFull ? 'text-amber-400 font-bold' : 'text-slate-400'}">
                  ${isParkFull ? '⚠️ Kapasitas Parkir Penuh' : 'Status Slot Parkir:'}
                </div>
                <div class="font-bold text-white text-xs">
                  ${isParkFull ? 'Harus perluas parkir agar bisa membeli armada baru' : `Tersedia ${maxPark - currentPark} slot parkir kosong (${currentPark}/${maxPark})`}
                </div>
              </div>
              ${isGarageUpgrading ? `
                <button disabled class="px-3 py-1.5 rounded-xl bg-slate-800/80 text-amber-300 border border-amber-500/30 text-xs font-bold cursor-not-allowed">
                  ⏳ Sedang Diperluas...
                </button>
              ` : `
                <button onclick="game.upgradeParkingCapacity('${biz.instanceId}')" class="btn-press px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold">
                  + Perluas Parkir (5 Slot) - Rp 35 Jt [⏱️ ${this.formatDuration(garageDurationSec)}]
                </button>
              `}
            </div>
            ${isGarageUpgrading ? `
              <div class="pt-1.5 border-t border-slate-800/60">
                <div class="flex items-center justify-between text-[11px] mb-1">
                  <span class="text-amber-300 font-bold flex items-center gap-1">
                    <span class="upgrade-pulsing-badge">🏗️</span> Konstruksi ke ${biz.garageUpgradeTargetCapacity} Slot
                  </span>
                  <span class="font-mono font-bold text-amber-400" data-biz-timer="${biz.garageUpgradeEndTime}">...</span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="h-full bg-amber-400 progress-striped rounded-full" data-biz-progress data-biz-start="${biz.garageUpgradeStartTime}" data-biz-end="${biz.garageUpgradeEndTime}"></div>
                </div>
              </div>
            ` : ''}
          </div>

          <!-- Showroom List -->
          <div>
            ${showroomCards}
          </div>
        `;
      }

      specificSectionHtml = `
        <!-- Sub-tabs: Armada Beroperasi vs Pembelian Armada -->
        <div class="flex items-center justify-between mb-3 bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button onclick="game.setDetailSubTab('active')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            this.detailSubTab === 'active' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
          }">
            <span>🚗 Armada Beroperasi</span>
            <span class="px-1.5 py-0.5 rounded-full text-[10px] ${
              this.detailSubTab === 'active' ? 'bg-emerald-500 text-slate-950 font-black' : 'bg-slate-850 text-slate-400'
            }">${vehicles.length}</span>
          </button>
          <button onclick="game.setDetailSubTab('buy')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
            this.detailSubTab === 'buy' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
          }">
            <span>🛒 Showroom Armada</span>
          </button>
        </div>

        ${fleetTabContent}
      `;
    }

    // DETAIL: LOGISTIK & PERGUDANGAN
    else if (sector.isLogistics) {
      if (!['active', 'buy', 'warehouse'].includes(this.detailSubTab)) {
        this.detailSubTab = 'active';
      }

      const trucks = biz.trucks || [];
      const tenants = biz.tenants || [];
      const currentPark = trucks.length;
      const maxPark = biz.parkingCapacity || 8;
      const isParkFull = currentPark >= maxPark;
      const isGarageUpgrading = !!biz.garageUpgradeInProgress;
      const garageDurationSec = this.getGarageUpgradeDuration(biz);

      biz.warehouseLevel = Math.min(10, Math.max(1, biz.warehouseLevel || biz.warehouseCapacity || 1));
      biz.warehouseCapacity = biz.warehouseLevel;
      const maxWare = biz.warehouseCapacity;
      const usedSlots = tenants.length;
      const isWarehouseUpgrading = !!biz.warehouseUpgradeInProgress;

      const truckCards = trucks.map(t => {
        const cat = LOGISTICS_FLEET_VEHICLES.find(x => x.id === t.modelId);
        if (!cat) return '';
        const kmPercent = Math.min(100, Math.round((t.km / cat.maxKm) * 100));
        const scrapVal = Math.round(cat.cost * 0.35 * Math.max(0.2, 1 - (t.km / cat.maxKm)));

        return `
          <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2 mb-2.5">
            <div class="flex items-center justify-between gap-2.5">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-14 h-12 rounded-xl bg-slate-800 overflow-hidden flex-shrink-0 border border-slate-700/60 relative">
                  <img src="${cat.image}" alt="${cat.name}" class="w-full h-full object-cover" onerror="this.style.display='none'">
                  <span class="absolute bottom-0.5 right-0.5 text-xs">${cat.icon}</span>
                </div>
                <div class="min-w-0">
                  <div class="font-bold text-white text-xs truncate">${cat.name}</div>
                  <div class="text-[10px] text-slate-400">${cat.type}</div>
                  <div class="text-[11px] text-emerald-400 font-semibold">+${this.formatCompact(cat.revenue)}/jam</div>
                </div>
              </div>
              <div class="text-right shrink-0">
                <span class="text-xs font-mono font-bold text-slate-300">${Math.floor(t.km).toLocaleString()} / ${cat.maxKm.toLocaleString()} KM</span>
                <div class="text-[10px] text-slate-400">Sisa Umur: ${Math.max(0, 100 - kmPercent)}%</div>
              </div>
            </div>

            <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div class="h-full ${kmPercent > 80 ? 'bg-amber-400' : 'bg-emerald-400'} transition-all" style="width: ${kmPercent}%"></div>
            </div>

            <div class="flex justify-end items-center pt-1 border-t border-slate-800/60 text-xs">
              <button onclick="game.sellLogisticsTruck('${biz.instanceId}', '${t.id}')" class="btn-press px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-900/40 text-slate-300 hover:text-rose-300 border border-slate-700 text-[11px] font-bold">
                Jual Truk Bekas (${this.formatCompact(scrapVal)})
              </button>
            </div>
          </div>
        `;
      }).join('');

      const tenantPartnersCards = LOGISTICS_TENANTS_CATALOG.map(t => {
        const isPartner = tenants.includes(t.id);
        const isLevelMet = (biz.warehouseLevel || 1) >= t.requiredWarehouseLevel;
        const isSlotAvailable = usedSlots < maxWare;
        const canAfford = this.state.cash >= t.contractFee;

        return `
          <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between mb-2">
            <div class="flex items-center gap-2.5">
              <span class="text-2xl">${t.icon}</span>
              <div>
                <div class="font-bold text-white text-xs">${t.name}</div>
                <div class="text-[11px] text-emerald-400 font-semibold">Sewa: +${this.formatCompact(t.hourlyRent)}/jam • Butuh 1 Slot</div>
                <div class="text-[10px] ${isLevelMet ? 'text-slate-400' : 'text-amber-400 font-bold'}">Syarat: Fasilitas Gudang Min. Level ${t.requiredWarehouseLevel}</div>
              </div>
            </div>

            <div>
              ${isPartner ? `
                <button onclick="game.terminateTenantContract('${biz.instanceId}', '${t.id}')" class="btn-press px-3 py-1.5 rounded-xl bg-rose-600/20 text-rose-300 border border-rose-500/30 text-xs font-bold">
                  Putus Kontrak
                </button>
              ` : (
                !isLevelMet ? `
                  <button onclick="game.upgradeWarehouse('${biz.instanceId}')" class="btn-press px-2.5 py-1.5 rounded-xl bg-slate-800 text-amber-300 border border-amber-500/40 text-[11px] font-bold" title="Tingkatkan fasilitas gudang untuk membuka kemitraan ini">
                    🔒 Butuh Lvl ${t.requiredWarehouseLevel}
                  </button>
                ` : (
                  !isSlotAvailable ? `
                    <button disabled class="px-2.5 py-1.5 rounded-xl bg-slate-800 text-slate-500 border border-slate-700 text-[11px] font-bold cursor-not-allowed">
                      ⚠️ Slot Penuh (${usedSlots}/${maxWare})
                    </button>
                  ` : `
                    <button onclick="game.signTenantContract('${biz.instanceId}', '${t.id}')" class="btn-press px-3 py-1.5 rounded-xl ${
                      canAfford
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    } font-black text-xs">
                      Bermitra (${this.formatCompact(t.contractFee)})
                    </button>
                  `
                )
              )}
            </div>
          </div>
        `;
      }).join('');

      const truckShowroom = LOGISTICS_FLEET_VEHICLES.map(cat => {
        const canBuy = this.state.cash >= cat.cost && !isParkFull;
        return `
          <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between mb-2.5 gap-2.5">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-16 h-14 rounded-xl bg-slate-800 overflow-hidden flex-shrink-0 border border-slate-700/60 relative">
                <img src="${cat.image}" alt="${cat.name}" class="w-full h-full object-cover" onerror="this.style.display='none'">
                <span class="absolute bottom-0.5 right-0.5 text-xs">${cat.icon}</span>
              </div>
              <div class="min-w-0">
                <div class="font-bold text-white text-xs truncate">${cat.name}</div>
                <div class="text-[10px] text-slate-400">${cat.type}</div>
                <div class="text-[11px] text-emerald-400 font-semibold">+${this.formatCompact(cat.revenue)}/jam • Max ${cat.maxKm.toLocaleString()} KM</div>
              </div>
            </div>
            <button onclick="game.buyLogisticsTruck('${biz.instanceId}', '${cat.id}')" class="btn-press px-3.5 py-1.5 rounded-xl font-black text-xs shrink-0 ${
              canBuy
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-slate-800 text-slate-400 border border-slate-700'
            }">
              Beli (${this.formatCompact(cat.cost)})
            </button>
          </div>
        `;
      }).join('');

      let logisticsTabContent = '';
      if (this.detailSubTab === 'active') {
        logisticsTabContent = `
          <!-- Garasi Truk Status with Real-World Timer -->
          <div class="p-3.5 rounded-xl bg-slate-950 border ${isGarageUpgrading ? 'border-amber-500/50 bg-amber-500/5' : 'border-slate-800'} mb-3 space-y-2">
            <div class="flex items-center justify-between">
              <div>
                <div class="text-[11px] text-slate-400">Kapasitas Garasi Truk:</div>
                <div class="font-bold text-white text-sm">${currentPark} / ${maxPark} Truk Terisi</div>
              </div>
              ${isGarageUpgrading ? `
                <button disabled class="px-3 py-1.5 rounded-xl bg-slate-800/80 text-amber-300 border border-amber-500/30 text-xs font-bold cursor-not-allowed">
                  ⏳ Sedang Diperluas...
                </button>
              ` : `
                <button onclick="game.upgradeParkingCapacity('${biz.instanceId}')" class="btn-press px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1 shadow-sm">
                  <span>+ Perluas Garasi (4 Slot) - Rp 95 Jt [⏱️ ${this.formatDuration(garageDurationSec)}]</span>
                </button>
              `}
            </div>
            ${isGarageUpgrading ? `
              <div class="pt-1.5 border-t border-slate-800/60">
                <div class="flex items-center justify-between text-[11px] mb-1">
                  <span class="text-amber-300 font-bold flex items-center gap-1">
                    <span class="upgrade-pulsing-badge">🏗️</span> Konstruksi ke ${biz.garageUpgradeTargetCapacity} Slot
                  </span>
                  <span class="font-mono font-bold text-amber-400" data-biz-timer="${biz.garageUpgradeEndTime}">...</span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="h-full bg-amber-400 progress-striped rounded-full" data-biz-progress data-biz-start="${biz.garageUpgradeStartTime}" data-biz-end="${biz.garageUpgradeEndTime}"></div>
                </div>
              </div>
            ` : ''}
          </div>

          <!-- Active Trucks -->
          <div>
            ${trucks.length > 0 ? truckCards : `
              <div class="glass-panel p-6 rounded-2xl border border-slate-800 text-center space-y-2.5">
                <div class="text-3xl">🚛</div>
                <div class="font-bold text-white text-xs">Belum Ada Truk Beroperasi</div>
                <p class="text-[11px] text-slate-400">Garasi Anda masih kosong. Buka tab Showroom Truk untuk memilih truk kargo Anda!</p>
                <button onclick="game.setDetailSubTab('buy')" class="btn-press px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/20">
                  🛒 Ke Showroom Truk
                </button>
              </div>
            `}
          </div>
        `;
      } else if (this.detailSubTab === 'buy') {
        logisticsTabContent = `
          <!-- Garasi Alert / Status -->
          <div class="p-3.5 rounded-xl bg-slate-950 border ${isGarageUpgrading ? 'border-amber-500/50 bg-amber-500/5' : (isParkFull ? 'border-amber-500/40 bg-amber-500/5' : 'border-slate-800')} mb-3 space-y-2">
            <div class="flex items-center justify-between">
              <div>
                <div class="text-[11px] ${isParkFull ? 'text-amber-400 font-bold' : 'text-slate-400'}">
                  ${isParkFull ? '⚠️ Garasi Penuh' : 'Status Slot Garasi:'}
                </div>
                <div class="font-bold text-white text-xs">
                  ${isParkFull ? 'Harus perluas garasi agar bisa menambah truk' : `Tersedia ${maxPark - currentPark} slot garasi kosong (${currentPark}/${maxPark})`}
                </div>
              </div>
              ${isGarageUpgrading ? `
                <button disabled class="px-3 py-1.5 rounded-xl bg-slate-800/80 text-amber-300 border border-amber-500/30 text-xs font-bold cursor-not-allowed">
                  ⏳ Sedang Diperluas...
                </button>
              ` : `
                <button onclick="game.upgradeParkingCapacity('${biz.instanceId}')" class="btn-press px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold">
                  + Perluas Garasi (4 Slot) - Rp 95 Jt [⏱️ ${this.formatDuration(garageDurationSec)}]
                </button>
              `}
            </div>
            ${isGarageUpgrading ? `
              <div class="pt-1.5 border-t border-slate-800/60">
                <div class="flex items-center justify-between text-[11px] mb-1">
                  <span class="text-amber-300 font-bold flex items-center gap-1">
                    <span class="upgrade-pulsing-badge">🏗️</span> Konstruksi ke ${biz.garageUpgradeTargetCapacity} Slot
                  </span>
                  <span class="font-mono font-bold text-amber-400" data-biz-timer="${biz.garageUpgradeEndTime}">...</span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="h-full bg-amber-400 progress-striped rounded-full" data-biz-progress data-biz-start="${biz.garageUpgradeStartTime}" data-biz-end="${biz.garageUpgradeEndTime}"></div>
                </div>
              </div>
            ` : ''}
          </div>

          <!-- Truck Showroom -->
          <div>
            ${truckShowroom}
          </div>
        `;
      } else if (this.detailSubTab === 'warehouse') {
        const curTier = WAREHOUSE_TIERS.find(t => t.level === (biz.warehouseLevel || 1)) || WAREHOUSE_TIERS[0];
        const nextTier = WAREHOUSE_TIERS.find(t => t.level === (biz.warehouseLevel || 1) + 1);

        logisticsTabContent = `
          <!-- Fasilitas & Tingkat Pergudangan -->
          <div class="p-3.5 rounded-xl bg-slate-950 border ${isWarehouseUpgrading ? 'border-blue-500/50 bg-blue-500/5' : 'border-slate-800'} space-y-2 mb-3">
            <div class="flex items-center justify-between">
              <div>
                <span class="text-[11px] text-slate-400 block font-semibold">Tingkat Fasilitas & Slot Gudang:</span>
                <span class="font-bold text-white text-xs ${isWarehouseUpgrading ? 'text-blue-400' : 'text-emerald-400'}">Level ${biz.warehouseLevel || 1} • ${curTier.name}</span>
              </div>
              <span class="text-xs font-mono text-slate-300 font-bold">${usedSlots} / ${maxWare} Slot Mitra Terisi</span>
            </div>
            <p class="text-[11px] text-slate-400">${curTier.desc}</p>

            <div class="pt-1 border-t border-slate-800/80">
              ${isWarehouseUpgrading ? `
                <div class="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 space-y-1.5">
                  <div class="flex items-center justify-between text-[11px]">
                    <span class="text-blue-300 font-bold flex items-center gap-1">
                      <span class="upgrade-pulsing-badge">🏗️</span> Sedang Ekspansi ke Level ${biz.warehouseUpgradeTargetLevel} (+1 Slot Mitra)
                    </span>
                    <span class="font-mono font-bold text-blue-400" data-biz-timer="${biz.warehouseUpgradeEndTime}">...</span>
                  </div>
                  <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div data-biz-progress data-biz-start="${biz.warehouseUpgradeStartTime}" data-biz-end="${biz.warehouseUpgradeEndTime}" class="h-full bg-gradient-to-r from-blue-500 to-emerald-400 progress-striped rounded-full"></div>
                  </div>
                </div>
              ` : (nextTier && (biz.warehouseLevel || 1) < 10 ? `
                <button onclick="game.upgradeWarehouse('${biz.instanceId}')" class="btn-press w-full py-2.5 rounded-xl bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/40 text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm">
                  <span>⬆️ Perluas Slot & Fasilitas ke Level ${nextTier.level} (+1 Slot: ${nextTier.name}) - ${this.formatCompact(nextTier.upgradeCost)} [⏱️ ${this.formatDuration(nextTier.upgradeDuration)}]</span>
                </button>
              ` : `
                <div class="text-xs text-amber-300 font-bold text-center py-2 px-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                  👑 Fasilitas Gudang & 10 Slot Mitra Telah Mencapai Tingkat Maksimal (Level 10)
                </div>
              `)}
            </div>
          </div>

          <!-- Deskripsi Kemitraan -->
          <div class="mb-2">
            <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400 mb-1">Daftar 10 Mitra Penyewa Gudang</h4>
            <p class="text-[11px] text-slate-400 mb-2">Bermitra dengan perusahaan penyewa untuk mengisi slot gudang (1 slot per mitra). Setiap kenaikan level membuka 1 slot dan 1 mitra baru hingga maksimal 10 mitra.</p>
          </div>
          
          <div>
            ${tenantPartnersCards}
          </div>
        `;
      }

      specificSectionHtml = `
        <!-- Sub-tabs: Truk Beroperasi vs Pembelian Truk vs Mitra Gudang -->
        <div class="flex items-center justify-between mb-3 bg-slate-950 p-1 rounded-xl border border-slate-800 gap-1">
          <button onclick="game.setDetailSubTab('active')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
            this.detailSubTab === 'active' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
          }">
            <span>🚛 Truk Aktif</span>
            <span class="px-1.5 py-0.5 rounded-full text-[10px] ${
              this.detailSubTab === 'active' ? 'bg-emerald-500 text-slate-950 font-black' : 'bg-slate-850 text-slate-400'
            }">${trucks.length}</span>
          </button>
          <button onclick="game.setDetailSubTab('buy')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
            this.detailSubTab === 'buy' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
          }">
            <span>🛒 Showroom</span>
          </button>
          <button onclick="game.setDetailSubTab('warehouse')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
            this.detailSubTab === 'warehouse' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
          }">
            <span>🏢 Mitra Gudang</span>
            <span class="px-1.5 py-0.5 rounded-full text-[10px] ${
              this.detailSubTab === 'warehouse' ? 'bg-emerald-500 text-slate-950 font-black' : 'bg-slate-850 text-slate-400'
            }">${tenants.length}</span>
          </button>
        </div>

        ${logisticsTabContent}
      `;
    }

    // DETAIL: BRAND FASHION ROADMAP & TAHAPAN
    else if (biz.sectorId === 'fashion') {
      const curStageIdx = Math.min(biz.level, FASHION_STAGES.length) - 1;
      const curStage = FASHION_STAGES[curStageIdx] || FASHION_STAGES[0];
      const isMaxStage = biz.level >= FASHION_STAGES.length;
      const nextStage = !isMaxStage ? FASHION_STAGES[biz.level] : null;
      const upgradeCost = this.getBusinessUpgradeCost(biz);
      const isUpgrading = !!biz.upgradeInProgress;

      let upgradeActionHtml = '';
      if (isUpgrading) {
        const remSec = Math.max(0, Math.ceil((biz.upgradeEndTime - Date.now()) / 1000));
        const startTime = biz.upgradeStartTime || Date.now();
        const endTime = biz.upgradeEndTime || (Date.now() + 1000);
        const progress = Math.min(100, Math.max(0, ((Date.now() - startTime) / (endTime - startTime)) * 100));

        upgradeActionHtml = `
          <div class="p-3.5 rounded-xl bg-slate-900/90 border border-amber-500/40 space-y-2">
            <div class="flex items-center justify-between text-xs">
              <span class="font-bold text-amber-300 flex items-center gap-1.5">
                <span class="upgrade-pulsing-badge">🏗️</span>
                Ekspansi Menuju Level ${biz.upgradeTargetLevel} Sedang Berjalan
              </span>
              <span data-biz-timer="${biz.upgradeEndTime}" class="font-mono font-bold text-amber-400">
                ${this.formatDuration(remSec)}
              </span>
            </div>
            <div class="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div data-biz-progress data-biz-start="${startTime}" data-biz-end="${endTime}" class="h-full bg-gradient-to-r from-amber-500 to-emerald-400 progress-striped" style="width: ${progress}%"></div>
            </div>
            <div class="text-[11px] text-slate-400 text-center">Desainer & tim produksi sedang mempersiapkan fasilitas baru...</div>
          </div>
        `;
      } else if (!isMaxStage && nextStage) {
        const canAfford = this.state.cash >= upgradeCost;
        upgradeActionHtml = `
          <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
            <div class="flex justify-between items-center text-xs">
              <div>
                <span class="text-[11px] text-slate-400 block font-semibold">Tingkatkan ke Tahap Berikutnya:</span>
                <span class="font-bold text-white">${nextStage.icon} Level ${nextStage.level}: ${nextStage.title}</span>
              </div>
              <span class="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px] font-bold">
                ⏱️ ${this.formatDuration(nextStage.upgradeDuration)}
              </span>
            </div>
            <button onclick="game.upgradeBusinessLevel('${biz.instanceId}')" class="btn-press w-full py-2.5 rounded-xl font-black text-xs transition ${
              canAfford
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-slate-800 text-slate-400 border border-slate-700'
            }">
              Mulai Proyek Ekspansi (${this.formatCompact(upgradeCost)})
            </button>
          </div>
        `;
      } else {
        upgradeActionHtml = `
          <div class="p-3.5 rounded-xl bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-transparent border border-amber-400/30 text-center space-y-1">
            <div class="text-xl">👑</div>
            <div class="font-black text-amber-300 text-xs">Puncak Mahakarya Adibusana Dunia</div>
            <p class="text-[11px] text-slate-300">Brand Anda telah tampil di Paris Fashion Week dan menguasai pasar kemewahan global.</p>
          </div>
        `;
      }

      // Visual Stepper Roadmap
      const roadmapStepsHtml = FASHION_STAGES.map(s => {
        const isPast = biz.level > s.level;
        const isCurrent = biz.level === s.level;

        let badgeClass = 'border-slate-800 bg-slate-950 text-slate-500';
        let statusBadge = '<span class="text-[10px] text-slate-500">🔒 Belum Terbuka</span>';
        if (isPast) {
          badgeClass = 'border-emerald-500/40 bg-emerald-500/5 text-slate-200';
          statusBadge = '<span class="text-[10px] text-emerald-400 font-bold">✓ Selesai Dicapai</span>';
        } else if (isCurrent) {
          badgeClass = 'border-amber-400/60 bg-amber-400/10 text-white shadow-sm ring-1 ring-amber-400/30';
          statusBadge = '<span class="text-[10px] text-amber-300 font-black animate-pulse">🔥 Tahap Operasional Saat Ini</span>';
        }

        return `
          <div class="p-3 rounded-xl border ${badgeClass} space-y-1.5 transition">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="text-xl">${s.icon}</span>
                <div>
                  <div class="font-bold text-xs ${isCurrent ? 'text-amber-300 font-black' : (isPast ? 'text-white' : 'text-slate-400')}">
                    Level ${s.level}: ${s.title}
                  </div>
                  <div class="text-[10px] text-slate-400">${s.marketScope}</div>
                </div>
              </div>
              <div class="text-right">
                ${statusBadge}
                <div class="text-[10px] font-mono font-bold ${isCurrent ? 'text-emerald-400' : 'text-slate-400'}">${s.multiplier}x Multiplier Omzet</div>
              </div>
            </div>
            <p class="text-[11px] text-slate-400 leading-relaxed">${s.desc}</p>
          </div>
        `;
      }).join('');

      specificSectionHtml = `
        <div class="space-y-3">
          <!-- Status Banner Saat Ini -->
          <div class="glass-panel p-3.5 rounded-2xl border border-slate-800 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-[11px] text-slate-400 font-semibold">Tahap Operasional Sekarang:</span>
              <span class="text-xs font-mono font-black text-amber-300">Level ${curStage.level} / ${FASHION_STAGES.length}</span>
            </div>
            <div class="flex items-center gap-2.5">
              <span class="text-2xl">${curStage.icon}</span>
              <div>
                <h4 class="font-bold text-white text-sm">${curStage.title}</h4>
                <div class="text-[11px] text-emerald-400 font-semibold">Cakupan Pasar: ${curStage.marketScope}</div>
              </div>
            </div>
            <div class="text-xs text-slate-300 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
              ${curStage.desc}
            </div>
          </div>

          <!-- Aksi Upgrade / Timer Proyek -->
          ${upgradeActionHtml}

          <!-- Roadmap Jenjang Level (1 - 6) -->
          <div class="space-y-2 pt-1">
            <div class="flex items-center justify-between">
              <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400">Roadmap Tahapan Brand Fashion</h4>
              <span class="text-[10px] text-slate-500">6 Tingkatan</span>
            </div>
            <div class="space-y-2">
              ${roadmapStepsHtml}
            </div>
          </div>
        </div>
      `;
    }

    // DETAIL: HOTEL & RESORT ROADMAP & FASILITAS BINTANG
    else if (biz.sectorId === 'hotel') {
      const curStageIdx = Math.min(biz.level, HOTEL_STAGES.length) - 1;
      const curStage = HOTEL_STAGES[curStageIdx] || HOTEL_STAGES[0];
      const isMaxStage = biz.level >= HOTEL_STAGES.length;
      const nextStage = !isMaxStage ? HOTEL_STAGES[biz.level] : null;
      const upgradeCost = this.getBusinessUpgradeCost(biz);
      const isUpgrading = !!biz.upgradeInProgress;
      const baseStars = biz.stars || (biz.subTypeId === 'hotel_luxury' ? 5 : (biz.subTypeId === 'hotel_business' ? 3 : 2));
      const currentStars = Math.min(5, baseStars + (curStage.starBonus || 0));
      const starIcons = '⭐'.repeat(currentStars);

      let upgradeActionHtml = '';
      if (isUpgrading) {
        const remSec = Math.max(0, Math.ceil((biz.upgradeEndTime - Date.now()) / 1000));
        const startTime = biz.upgradeStartTime || Date.now();
        const endTime = biz.upgradeEndTime || (Date.now() + 1000);
        const progress = Math.min(100, Math.max(0, ((Date.now() - startTime) / (endTime - startTime)) * 100));

        upgradeActionHtml = `
          <div class="p-3.5 rounded-xl bg-slate-900/90 border border-amber-500/40 space-y-2">
            <div class="flex items-center justify-between text-xs">
              <span class="font-bold text-amber-300 flex items-center gap-1.5">
                <span class="upgrade-pulsing-badge">🏗️</span>
                Konstruksi Fasilitas Level ${biz.upgradeTargetLevel} Sedang Berjalan
              </span>
              <span data-biz-timer="${biz.upgradeEndTime}" class="font-mono font-bold text-amber-400">
                ${this.formatDuration(remSec)}
              </span>
            </div>
            <div class="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div data-biz-progress data-biz-start="${startTime}" data-biz-end="${endTime}" class="h-full bg-gradient-to-r from-amber-500 to-emerald-400 progress-striped" style="width: ${progress}%"></div>
            </div>
            <div class="text-[11px] text-slate-400 text-center">Tim kontraktor sedang memperluas fasilitas hotel & resort...</div>
          </div>
        `;
      } else if (!isMaxStage && nextStage) {
        const canAfford = this.state.cash >= upgradeCost;
        const nextStars = Math.min(5, baseStars + (nextStage.starBonus || 0));
        upgradeActionHtml = `
          <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
            <div class="flex justify-between items-center text-xs">
              <div>
                <span class="text-[11px] text-slate-400 block font-semibold">Tingkatkan Fasilitas & Bintang:</span>
                <span class="font-bold text-white">Level ${nextStage.level}: ${nextStage.name} (${'⭐'.repeat(nextStars)})</span>
              </div>
              <span class="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px] font-bold">
                ⏱️ ${this.formatDuration(nextStage.upgradeDuration)}
              </span>
            </div>
            <button onclick="game.upgradeBusinessLevel('${biz.instanceId}')" class="btn-press w-full py-2.5 rounded-xl font-black text-xs transition ${
              canAfford
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-slate-800 text-slate-400 border border-slate-700'
            }">
              Mulai Konstruksi Fasilitas (${this.formatCompact(upgradeCost)})
            </button>
          </div>
        `;
      } else {
        upgradeActionHtml = `
          <div class="p-3.5 rounded-xl bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-transparent border border-amber-400/30 text-center space-y-1">
            <div class="text-xl">👑</div>
            <div class="font-black text-amber-300 text-xs">Resort Super Kemewahan Puncak Dunia</div>
            <p class="text-[11px] text-slate-300">Hotel Anda telah diakui sebagai destinasi elit selebritas dan tamu kehormatan internasional.</p>
          </div>
        `;
      }

      // Visual Stepper Roadmap Hotel
      const roadmapStepsHtml = HOTEL_STAGES.map(s => {
        const isPast = biz.level > s.level;
        const isCurrent = biz.level === s.level;
        const stageStars = Math.min(5, baseStars + (s.starBonus || 0));

        let badgeClass = 'border-slate-800 bg-slate-950 text-slate-500';
        let statusBadge = '<span class="text-[10px] text-slate-500">🔒 Belum Dibangun</span>';
        if (isPast) {
          badgeClass = 'border-emerald-500/40 bg-emerald-500/5 text-slate-200';
          statusBadge = '<span class="text-[10px] text-emerald-400 font-bold">✓ Fasilitas Beroperasi</span>';
        } else if (isCurrent) {
          badgeClass = 'border-amber-400/60 bg-amber-400/10 text-white shadow-sm ring-1 ring-amber-400/30';
          statusBadge = '<span class="text-[10px] text-amber-300 font-black animate-pulse">🔥 Status Operasional Saat Ini</span>';
        }

        return `
          <div class="p-3 rounded-xl border ${badgeClass} space-y-1.5 transition">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="text-xl">🏨</span>
                <div>
                  <div class="font-bold text-xs ${isCurrent ? 'text-amber-300 font-black' : (isPast ? 'text-white' : 'text-slate-400')}">
                    Level ${s.level}: ${s.name}
                  </div>
                  <div class="text-[10px] text-amber-400 font-bold">${'⭐'.repeat(stageStars)} (Bintang ${stageStars})</div>
                </div>
              </div>
              <div class="text-right">
                ${statusBadge}
                <div class="text-[10px] font-mono font-bold ${isCurrent ? 'text-emerald-400' : 'text-slate-400'}">${s.multiplier}x Multiplier Okupansi</div>
              </div>
            </div>
            <p class="text-[11px] text-slate-400 leading-relaxed">${s.desc}</p>
          </div>
        `;
      }).join('');

      specificSectionHtml = `
        <div class="space-y-3">
          <!-- Status Banner Hotel Saat Ini -->
          <div class="glass-panel p-3.5 rounded-2xl border border-slate-800 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-[11px] text-slate-400 font-semibold">Taraf Akreditasi Hotel:</span>
              <span class="text-xs font-mono font-black text-amber-300">Level ${curStage.level} / ${HOTEL_STAGES.length}</span>
            </div>
            <div class="flex items-center gap-2.5">
              <span class="text-2xl">🏨</span>
              <div>
                <h4 class="font-bold text-white text-sm">${curStage.name}</h4>
                <div class="text-xs text-amber-400 font-black tracking-wider">${starIcons} Hotel Bintang ${currentStars}</div>
              </div>
            </div>
            <div class="text-xs text-slate-300 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
              ${curStage.desc}
            </div>
          </div>

          <!-- Aksi Upgrade / Timer Proyek -->
          ${upgradeActionHtml}

          <!-- Roadmap Jenjang Fasilitas Bintang (Level 1 - 6) -->
          <div class="space-y-2 pt-1">
            <div class="flex items-center justify-between">
              <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400">Roadmap Fasilitas & Kenaikan Bintang</h4>
              <span class="text-[10px] text-slate-500">6 Tingkatan Kemewahan</span>
            </div>
            <div class="space-y-2">
              ${roadmapStepsHtml}
            </div>
          </div>
        </div>
      `;
    }

    // DETAIL: BANK & ANAK USAHA SEKURITAS
    else if (sector.isBank) {
      if (!['bank_ops', 'securities'].includes(this.detailSubTab)) {
        this.detailSubTab = 'bank_ops';
      }

      const custDep = this.getBankCustomerDeposits(biz);
      const reqDep = this.getBankRequiredCustomerDeposits(biz.level);
      const growthRate = this.getBankDepositGrowthRate(biz);
      const isReqMet = custDep >= reqDep;
      const percentDep = Math.min(100, Math.floor((custDep / reqDep) * 100));
      const upgradeCost = this.getBusinessUpgradeCost(biz);
      const durationSec = this.getUpgradeDurationSeconds(biz);
      const isUpgrading = !!biz.upgradeInProgress;
      const canAfford = this.state.cash >= upgradeCost;

      const bankProfit = this.calculateBankProfit(biz);
      const secStatus = this.getBankSecuritiesStatus(biz);
      const secBreakdown = this.calculateBankSecuritiesBreakdown(biz);

      let bankTabContent = '';
      if (this.detailSubTab === 'bank_ops') {
        let upgradeActionHtml = '';
        if (isUpgrading) {
          const remSec = Math.max(0, Math.ceil((biz.upgradeEndTime - Date.now()) / 1000));
          const startTime = biz.upgradeStartTime || Date.now();
          const endTime = biz.upgradeEndTime || (Date.now() + 1000);
          const progress = Math.min(100, Math.max(0, ((Date.now() - startTime) / (endTime - startTime)) * 100));

          upgradeActionHtml = `
            <div class="p-3.5 rounded-xl bg-slate-900/90 border border-blue-500/40 space-y-2">
              <div class="flex items-center justify-between text-xs">
                <span class="font-bold text-blue-300 flex items-center gap-1.5">
                  <span class="upgrade-pulsing-badge">🏗️</span>
                  Ekspansi Akreditasi Level ${biz.upgradeTargetLevel} Sedang Berjalan
                </span>
                <span data-biz-timer="${biz.upgradeEndTime}" class="font-mono font-bold text-blue-400">
                  ${this.formatDuration(remSec)}
                </span>
              </div>
              <div class="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                <div data-biz-progress data-biz-start="${startTime}" data-biz-end="${endTime}" class="h-full bg-blue-400 progress-striped" style="width: ${progress}%"></div>
              </div>
              <div class="text-[11px] text-slate-400 text-center">Otoritas jasa keuangan & arsitek sedang meninjau gedung kantor cabang baru...</div>
            </div>
          `;
        } else {
          upgradeActionHtml = `
            <button onclick="game.upgradeBusinessLevel('${biz.instanceId}')" class="btn-press w-full py-2.5 rounded-xl font-black text-xs transition ${
              canAfford && isReqMet
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-slate-800 text-slate-400 border border-slate-700'
            }">
              ${!isReqMet ? `🔒 Butuh DPK ${this.formatCompact(reqDep)} • ` : ''}Tingkatkan Bank ke Level ${biz.level + 1} (${this.formatCompact(upgradeCost)}) • ⏱️ ${this.formatDuration(durationSec)}
            </button>
          `;
        }

        bankTabContent = `
          <!-- Status Modal & Simpanan Nasabah -->
          <div class="glass-panel p-4 rounded-2xl border border-slate-800 space-y-2.5 text-xs">
            <div class="flex items-center justify-between pb-2 border-b border-slate-800">
              <span class="text-slate-400">Akreditasi Bank:</span>
              <span class="font-extrabold text-blue-400 font-mono text-sm">Level ${biz.level}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-400">Cadangan Kas Brankas:</span>
              <span class="font-bold text-emerald-400">${this.formatMoney(biz.vault || 0)}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-400">Total Simpanan Nasabah (DPK):</span>
              <span class="font-black text-white text-sm">${this.formatMoney(custDep)}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-400">Laba Bunga Kredit Bersih:</span>
              <span class="font-bold ${bankProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${bankProfit >= 0 ? '+' : ''}${this.formatCompact(bankProfit)}/jam</span>
            </div>
            ${secStatus.isActive ? `
              <div class="flex items-center justify-between">
                <span class="text-slate-400">Dividen Anak Usaha Sekuritas:</span>
                <span class="font-bold text-indigo-300">+${this.formatCompact(secBreakdown.total)}/jam</span>
              </div>
            ` : ''}
            <div class="flex items-center justify-between text-[11px] pt-1.5 border-t border-slate-800/80">
              <span class="text-slate-400">Arus Masuk Nasabah Otomatis:</span>
              <span class="font-bold ${isReqMet ? 'text-amber-400' : 'text-blue-400'}">${isReqMet ? 'Mentok (Upgrade Level)' : `+${this.formatCompact(growthRate)}/jam${secStatus.isActive ? ' (Sinergi +25%)' : ''}`}</span>
            </div>
          </div>

          <!-- Syarat Ekspansi Level Berikutnya -->
          <div class="glass-panel p-4 rounded-2xl border ${isReqMet ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-amber-500/40 bg-amber-500/5'} space-y-2 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-bold ${isReqMet ? 'text-emerald-400' : 'text-amber-300'} flex items-center gap-1.5">
                <span>${isReqMet ? '✅' : '📋'}</span>
                Syarat Ekspansi Akreditasi Level ${biz.level + 1}
              </span>
              <span class="font-mono font-bold ${isReqMet ? 'text-emerald-400' : 'text-amber-400'}">${percentDep}%</span>
            </div>

            <div class="flex items-center justify-between text-[11px] pt-1">
              <span class="text-slate-400">Target Simpanan Nasabah:</span>
              <span class="font-bold text-white">${this.formatMoney(reqDep)}</span>
            </div>

            <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div class="h-full ${isReqMet ? 'bg-emerald-400' : 'bg-amber-400'} transition-all" style="width: ${percentDep}%"></div>
            </div>

            <div class="text-[11px] ${isReqMet ? 'text-emerald-300 font-semibold' : 'text-slate-400'} pt-1">
              ${isReqMet
                ? '✓ Syarat simpanan nasabah telah terpenuhi! Anda dapat memulai proyek ekspansi.'
                : `💡 Butuh tambahan DPK nasabah senilai ${this.formatCompact(reqDep - custDep)} lagi. Simpanan bertambah sendiri seiring waktu & saat offline (+${this.formatCompact(growthRate)}/jam). Naikkan bunga simpanan di panel pengaturan untuk mempercepat arus masuk nasabah!`
              }
            </div>
          </div>

          <!-- Aksi Upgrade Level Bank -->
          ${upgradeActionHtml}

          <!-- Buka Panel Suku Bunga & Brankas -->
          <button onclick="game.openBankModal('${biz.instanceId}')" class="btn-press w-full py-2.5 rounded-xl bg-blue-600/30 hover:bg-blue-600/50 border border-blue-500/40 text-blue-300 font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm">
            <span>⚙️ Atur Suku Bunga & Setor/Tarik Brankas Bank</span>
          </button>
        `;
      } else {
        // SUB-TAB 2: ANAK USAHA SEKURITAS
        if (secStatus.isLicensing) {
          const prog = biz.securities.foundingInProgress;
          const remSec = Math.max(0, Math.ceil((prog.endTime - Date.now()) / 1000));
          const progress = Math.min(100, Math.max(0, ((Date.now() - prog.startTime) / (prog.endTime - prog.startTime)) * 100));
          bankTabContent = `
            <div class="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/40 space-y-2.5 text-xs">
              <div class="flex items-center justify-between">
                <span class="font-bold text-indigo-300 flex items-center gap-1.5">
                  <span class="upgrade-pulsing-badge">📊</span>
                  Perizinan OJK & BEI Anak Usaha Sekuritas
                </span>
                <span data-biz-timer="${prog.endTime}" class="font-mono font-bold text-indigo-400">${this.formatDuration(remSec)}</span>
              </div>
              <div class="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                <div data-biz-progress data-biz-start="${prog.startTime}" data-biz-end="${prog.endTime}" class="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 progress-striped" style="width: ${progress}%"></div>
              </div>
              <div class="text-[11px] text-slate-300 text-center">
                Tim legal sedang menyelesaikan registrasi anggota bursa efek & infrastruktur rekening dana nasabah (RDN)...
              </div>
            </div>
          `;
        } else if (!secStatus.isActive) {
          const dpkPct = Math.min(100, Math.floor((secStatus.custDep / secStatus.reqDpk) * 100));
          const stockPct = Math.min(100, Math.floor((secStatus.stockVal / secStatus.reqStock) * 100));
          const canAffordFee = this.state.cash >= secStatus.foundingCost;
          const readyToOpen = secStatus.dpkMet && secStatus.stockMet && canAffordFee;

          bankTabContent = `
            <div class="glass-panel p-4 rounded-2xl border border-indigo-500/30 bg-gradient-to-b from-indigo-500/10 to-transparent space-y-3 text-xs">
              <div class="flex items-start gap-2.5">
                <span class="text-3xl">📊</span>
                <div>
                  <h4 class="font-black text-white text-sm">Anak Usaha Perusahaan Efek & Sekuritas</h4>
                  <p class="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                    Perluas kerajaan perbankan Anda ke pasar modal! Anak usaha sekuritas meraup fee transaksi brokerage dari DPK Bank + nilai portofolio saham Anda, serta memberi bonus <strong class="text-emerald-400">+25% pertumbuhan DPK Bank</strong>.
                  </p>
                </div>
              </div>

              <!-- Syarat 1: DPK Bank -->
              <div class="p-3 rounded-xl bg-slate-950/90 border ${secStatus.dpkMet ? 'border-emerald-500/40' : 'border-slate-800'} space-y-1.5">
                <div class="flex items-center justify-between text-[11px]">
                  <span class="font-bold ${secStatus.dpkMet ? 'text-emerald-400' : 'text-amber-300'}">
                    ${secStatus.dpkMet ? '✅' : '1️⃣'} Syarat DPK Simpanan Nasabah Bank
                  </span>
                  <span class="font-mono font-bold text-white">${dpkPct}%</span>
                </div>
                <div class="flex justify-between text-[11px] text-slate-400">
                  <span>Saat Ini: <strong class="text-white">${this.formatCompact(secStatus.custDep)}</strong></span>
                  <span>Target: <strong class="text-amber-300">${this.formatCompact(secStatus.reqDpk)}</strong></span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="h-full ${secStatus.dpkMet ? 'bg-emerald-400' : 'bg-amber-400'} transition-all" style="width: ${dpkPct}%"></div>
                </div>
              </div>

              <!-- Syarat 2: Nilai Portofolio Saham -->
              <div class="p-3 rounded-xl bg-slate-950/90 border ${secStatus.stockMet ? 'border-emerald-500/40' : 'border-slate-800'} space-y-1.5">
                <div class="flex items-center justify-between text-[11px]">
                  <span class="font-bold ${secStatus.stockMet ? 'text-emerald-400' : 'text-amber-300'}">
                    ${secStatus.stockMet ? '✅' : '2️⃣'} Syarat Nilai Portofolio Saham Pemain
                  </span>
                  <span class="font-mono font-bold text-white">${stockPct}%</span>
                </div>
                <div class="flex justify-between text-[11px] text-slate-400">
                  <span>Nilai Saham Anda: <strong class="text-white">${this.formatCompact(secStatus.stockVal)}</strong></span>
                  <span>Target: <strong class="text-amber-300">${this.formatCompact(secStatus.reqStock)}</strong></span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="h-full ${secStatus.stockMet ? 'bg-emerald-400' : 'bg-blue-400'} transition-all" style="width: ${stockPct}%"></div>
                </div>
                ${!secStatus.stockMet ? `
                  <button onclick="game.switchTab('invest'); game.switchInvestSubTab('stocks');" class="btn-press mt-1 px-3 py-1 rounded-lg bg-blue-600/30 hover:bg-blue-600/50 border border-blue-500/40 text-blue-300 font-bold text-[10px]">
                    📈 Beli Saham di Bursa Investasi →
                  </button>
                ` : ''}
              </div>

              <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-[11px]">
                <span class="text-slate-400">Modal Disetor Pendirian & Izin OJK:</span>
                <span class="font-mono font-black ${canAffordFee ? 'text-white' : 'text-rose-400'}">${this.formatMoney(secStatus.foundingCost)}</span>
              </div>

              <button onclick="game.openBankSecurities('${biz.instanceId}')" ${!readyToOpen ? 'disabled' : ''} class="btn-press w-full py-3 rounded-xl font-black text-xs transition ${
                readyToOpen
                  ? 'bg-gradient-to-r from-indigo-500 to-emerald-400 hover:brightness-110 text-slate-950 shadow-lg shadow-indigo-500/20'
                  : 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
              }">
                ${!secStatus.dpkMet || !secStatus.stockMet
                  ? '🔒 Penuhi Syarat DPK & Portofolio Saham Terlebih Dahulu'
                  : (!canAffordFee
                    ? `⚠️ Saldo Kas Kurang (${this.formatCompact(secStatus.foundingCost)})`
                    : `📊 Buka Anak Usaha Sekuritas (${this.formatCompact(secStatus.foundingCost)}) • ⏱️ ${this.formatDuration(secStatus.cfg.LICENSING_DURATION_SEC)}`)}
              </button>
            </div>
          `;
        } else {
          // SEKURITAS SUDAH AKTIF
          const stage = secBreakdown.stage;
          const nextStage = secStatus.nextStage;
          let secUpgradeHtml = '';
          if (secStatus.isUpgrading) {
            const prog = biz.securities.upgradeInProgress;
            const remSec = Math.max(0, Math.ceil((prog.endTime - Date.now()) / 1000));
            const progress = Math.min(100, Math.max(0, ((Date.now() - prog.startTime) / (prog.endTime - prog.startTime)) * 100));
            secUpgradeHtml = `
              <div class="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/40 space-y-2 text-xs">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-indigo-300 flex items-center gap-1.5">
                    <span class="upgrade-pulsing-badge">📈</span>
                    Ekspansi Sekuritas ke Level ${prog.targetLevel}
                  </span>
                  <span data-biz-timer="${prog.endTime}" class="font-mono font-bold text-indigo-400">${this.formatDuration(remSec)}</span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div data-biz-progress data-biz-start="${prog.startTime}" data-biz-end="${prog.endTime}" class="h-full bg-indigo-400 progress-striped" style="width: ${progress}%"></div>
                </div>
              </div>
            `;
          } else if (nextStage) {
            const canAffordNext = this.state.cash >= nextStage.upgradeCost;
            secUpgradeHtml = `
              <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
                <div class="flex items-center justify-between">
                  <div>
                    <span class="text-[10px] text-slate-400 block">Tingkatkan Divisi Sekuritas:</span>
                    <span class="font-bold text-white">${nextStage.icon} Level ${nextStage.level}: ${nextStage.name}</span>
                  </div>
                  <span class="text-[11px] font-mono text-amber-400 font-bold">⏱️ ${this.formatDuration(nextStage.upgradeDuration)}</span>
                </div>
                <button onclick="game.upgradeBankSecurities('${biz.instanceId}')" class="btn-press w-full py-2.5 rounded-xl font-black text-xs transition ${
                  canAffordNext
                    ? 'bg-indigo-500 hover:bg-indigo-400 text-slate-950 shadow-md shadow-indigo-500/20'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }">
                  Ekspansi Sekuritas (${this.formatCompact(nextStage.upgradeCost)})
                </button>
              </div>
            `;
          } else {
            secUpgradeHtml = `
              <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-center text-xs font-bold text-amber-300">
                👑 Anak Usaha Sekuritas Telah Mencapai Level Maksimal (Level 5 Prime Brokerage)!
              </div>
            `;
          }

          const stagesListHtml = secStatus.cfg.STAGES.map(st => {
            const isCur = st.level === secStatus.secLevel;
            const isPast = st.level < secStatus.secLevel;
            return `
              <div class="p-2.5 rounded-xl border ${isCur ? 'border-indigo-400/60 bg-indigo-500/10' : (isPast ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-slate-800 bg-slate-950 opacity-70')} flex items-center justify-between gap-2 text-[11px]">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="text-lg">${st.icon}</span>
                  <div class="min-w-0">
                    <div class="font-bold text-white truncate">Lvl ${st.level}: ${st.name}</div>
                    <div class="text-[10px] text-slate-400 truncate">${st.desc}</div>
                  </div>
                </div>
                <span class="shrink-0 font-bold ${isCur ? 'text-indigo-300' : (isPast ? 'text-emerald-400' : 'text-slate-500')}">
                  ${isCur ? '🔥 Aktif' : (isPast ? '✓' : '🔒')}
                </span>
              </div>
            `;
          }).join('');

          bankTabContent = `
            <div class="glass-panel p-4 rounded-2xl border border-indigo-500/40 bg-indigo-500/5 space-y-2.5 text-xs">
              <div class="flex items-center justify-between pb-2 border-b border-slate-800">
                <div class="flex items-center gap-2">
                  <span class="text-2xl">${stage.icon}</span>
                  <div>
                    <div class="text-[10px] text-indigo-300 font-bold uppercase">Sekuritas Level ${secStatus.secLevel}/${secStatus.cfg.STAGES.length}</div>
                    <div class="font-black text-white text-sm">${stage.name}</div>
                  </div>
                </div>
                <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold">✓ Aktif</span>
              </div>

              <div class="space-y-1.5 text-[11px]">
                <div class="flex justify-between">
                  <span class="text-slate-400">Fee Operasional Brokerage Dasar:</span>
                  <span class="font-mono font-bold text-white">+${this.formatCompact(secBreakdown.baseFee)}/jam</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Fee Pengelolaan DPK (${(stage.dpkRate * 100).toFixed(2)}%):</span>
                  <span class="font-mono font-bold text-blue-400">+${this.formatCompact(secBreakdown.dpkFee)}/jam</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Fee Kustodian Saham (${(stage.stockRate * 100).toFixed(2)}% × ${this.formatCompact(secStatus.stockVal)}):</span>
                  <span class="font-mono font-bold text-indigo-300">+${this.formatCompact(secBreakdown.stockFee)}/jam</span>
                </div>
                <div class="flex justify-between pt-1.5 border-t border-slate-800 text-xs">
                  <span class="font-bold text-slate-200">Total Pendapatan Sekuritas:</span>
                  <span class="font-mono font-black text-emerald-400">+${this.formatMoney(secBreakdown.total)}/jam</span>
                </div>
              </div>

              <div class="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-300 font-semibold text-center">
                ⚡ Sinergi Perbankan Aktif: Arus masuk DPK Bank bertambah +25% lebih cepat!
              </div>
            </div>

            ${secUpgradeHtml}

            <div class="space-y-2 pt-1">
              <div class="text-xs uppercase tracking-wider font-extrabold text-slate-400">Jenjang Anak Usaha Sekuritas</div>
              <div class="space-y-1.5">
                ${stagesListHtml}
              </div>
            </div>
          `;
        }
      }

      specificSectionHtml = `
        <div class="space-y-3">
          <!-- Sub-Tab Switcher Bank -->
          <div class="flex items-center gap-1.5 p-1 bg-slate-900/90 rounded-xl border border-slate-800">
            <button onclick="game.setDetailSubTab('bank_ops')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'bank_ops' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>🏦 Operasional Bank</span>
            </button>
            <button onclick="game.setDetailSubTab('securities')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              this.detailSubTab === 'securities' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>📊 Anak Usaha Sekuritas</span>
              ${secStatus.isActive
                ? `<span class="px-1.5 py-0.2 rounded-full text-[9px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-black">Lvl ${secStatus.secLevel}</span>`
                : (secStatus.isLicensing
                  ? `<span class="px-1.5 py-0.2 rounded-full text-[9px] bg-indigo-500 text-slate-950 font-black animate-pulse">OJK</span>`
                  : `<span class="px-1.5 py-0.2 rounded-full text-[9px] ${secStatus.dpkMet && secStatus.stockMet ? 'bg-emerald-500 text-slate-950 font-black' : 'bg-slate-800 text-amber-400 border border-amber-500/30'}">${secStatus.dpkMet && secStatus.stockMet ? 'Siap' : '🔒'}</span>`)}
            </button>
          </div>

          ${bankTabContent}
        </div>
      `;
    }

    // DETAIL: PERUSAHAAN HEDGE FUND GLOBAL
    else if (sector.isHedgeFund || biz.sectorId === 'hedge_fund') {
      if (!['fund_ops', 'strategies'].includes(this.detailSubTab)) {
        this.detailSubTab = 'fund_ops';
      }

      const hf = this.calculateHedgeFundProfit(biz);
      const aumGrowthRate = this.getHedgeFundAumGrowthRate(biz);
      const reqAum = this.getHedgeFundRequiredAum(biz.level);
      const isAumMet = hf.totalAum >= reqAum;
      const aumPct = Math.min(100, Math.floor((hf.totalAum / reqAum) * 100));
      const upgradeCost = this.getBusinessUpgradeCost(biz);
      const durationSec = this.getUpgradeDurationSeconds(biz);
      const isUpgrading = !!biz.upgradeInProgress;
      const canAffordUpgrade = this.state.cash >= upgradeCost;

      const levels = typeof HEDGE_FUND_LEVELS !== 'undefined' ? HEDGE_FUND_LEVELS : [];
      const tier = levels.find(t => t.level === (biz.level || 1)) || { title: `Global Capital Tier ${biz.level}`, icon: '📊' };

      let hfTabContent = '';
      if (this.detailSubTab === 'fund_ops') {
        let upgradeHtml = '';
        if (isUpgrading) {
          const remSec = Math.max(0, Math.ceil((biz.upgradeEndTime - Date.now()) / 1000));
          const startTime = biz.upgradeStartTime || Date.now();
          const endTime = biz.upgradeEndTime || (Date.now() + 1000);
          const progress = Math.min(100, Math.max(0, ((Date.now() - startTime) / (endTime - startTime)) * 100));
          upgradeHtml = `
            <div class="p-3.5 rounded-xl bg-slate-900/90 border border-emerald-500/40 space-y-2 text-xs">
              <div class="flex items-center justify-between">
                <span class="font-bold text-emerald-300 flex items-center gap-1.5">
                  <span class="upgrade-pulsing-badge">🏗️</span>
                  Ekspansi Skala Hedge Fund Level ${biz.upgradeTargetLevel}
                </span>
                <span data-biz-timer="${biz.upgradeEndTime}" class="font-mono font-bold text-emerald-400">${this.formatDuration(remSec)}</span>
              </div>
              <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div data-biz-progress data-biz-start="${startTime}" data-biz-end="${endTime}" class="h-full bg-emerald-400 progress-striped" style="width: ${progress}%"></div>
              </div>
            </div>
          `;
        } else {
          upgradeHtml = `
            <button onclick="game.upgradeBusinessLevel('${biz.instanceId}')" class="btn-press w-full py-2.5 rounded-xl font-black text-xs transition ${
              canAffordUpgrade && isAumMet
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-slate-800 text-slate-400 border border-slate-700'
            }">
              ${!isAumMet ? `🔒 Butuh Total AUM ${this.formatCompact(reqAum)} • ` : ''}Tingkatkan Skala ke Level ${biz.level + 1} (${this.formatCompact(upgradeCost)}) • ⏱️ ${this.formatDuration(durationSec)}
            </button>
          `;
        }

        hfTabContent = `
          <!-- Rincian Pendapatan 2 & 20 Hedge Fund -->
          <div class="glass-panel p-4 rounded-2xl border border-slate-800 space-y-2 text-xs">
            <div class="font-bold text-slate-300 pb-1.5 border-b border-slate-800 flex items-center justify-between">
              <span>💰 Sumber Laba Per Jam</span>
              <span class="text-[10px] font-mono text-indigo-300">Alpha Pasar: ${hf.alpha.toFixed(2)}x</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-400">Management Fee (AUM Investor):</span>
              <span class="font-mono font-bold text-blue-400">+${this.formatCompact(hf.mgmtFee)}/jam</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-400">Performance Fee (20% Profit LP):</span>
              <span class="font-mono font-bold text-amber-300">+${this.formatCompact(hf.perfFee)}/jam</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-400">Imbal Hasil Modal Sendiri (GP):</span>
              <span class="font-mono font-bold text-emerald-400">+${this.formatCompact(hf.ownReturn)}/jam</span>
            </div>
            <div class="flex justify-between pt-1.5 border-t border-slate-800 text-xs">
              <span class="font-bold text-white">Total Keuntungan Bersih:</span>
              <span class="font-mono font-black text-emerald-400">+${this.formatMoney(hf.totalProfit)}/jam</span>
            </div>
          </div>

          <!-- Kelola Modal Sendiri (GP Capital) -->
          <div class="glass-panel p-4 rounded-2xl border border-slate-800 space-y-2.5 text-xs">
            <div class="flex items-center justify-between">
              <div>
                <span class="text-[10px] text-slate-400 block uppercase font-bold">Modal Sendiri (GP Capital)</span>
                <span class="text-sm font-black text-emerald-400 font-mono">${this.formatMoney(hf.ownCapital)}</span>
              </div>
              <div class="text-right">
                <span class="text-[10px] text-slate-400 block uppercase font-bold">Dana Investor Eksternal (LP)</span>
                <span class="text-sm font-black text-white font-mono">${this.formatMoney(hf.investorAum)}</span>
              </div>
            </div>
            <div class="flex items-center justify-between text-[11px] pt-1 border-t border-slate-800/80">
              <span class="text-slate-400">Arus Masuk Investor Otomatis:</span>
              <span class="font-bold ${biz.acceptingInvestors === false ? 'text-rose-400' : (isAumMet ? 'text-amber-400' : 'text-blue-400')}">${biz.acceptingInvestors === false ? 'Ditutup (Tidak Menerima LP)' : (isAumMet ? 'Mentok (Upgrade Level)' : `+${this.formatCompact(aumGrowthRate)}/jam`)}</span>
            </div>
            <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-[11px]">
              <div>
                <div class="font-bold text-slate-200">Penerimaan Dana Nasabah (LP)</div>
                <div class="text-[10px] text-slate-400">${biz.acceptingInvestors === false ? 'Ditutup: hanya mengelola dana yang sudah masuk.' : 'Terbuka: otomatis menerima tambahan dana investor.'}</div>
              </div>
              <button onclick="game.toggleHedgeFundInvestorIntake('${biz.instanceId}')" class="btn-press px-2.5 py-1.5 rounded-lg font-black text-[10px] shrink-0 transition ${
                biz.acceptingInvestors === false
                  ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-sm'
              }">
                ${biz.acceptingInvestors === false ? '🔴 Ditutup' : '🟢 Menerima'}
              </button>
            </div>
            <div class="grid grid-cols-3 gap-1.5 pt-1">
              <button onclick="game.addHedgeFundCapital('${biz.instanceId}', 5000000000)" class="btn-press py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold text-[11px]">
                + Setor 5 M
              </button>
              <button onclick="game.addHedgeFundCapital('${biz.instanceId}', 25000000000)" class="btn-press py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold text-[11px]">
                + Setor 25 M
              </button>
              <button onclick="game.addHedgeFundCapital('${biz.instanceId}', 100000000000)" class="btn-press py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-black text-[11px]">
                + Setor 100 M
              </button>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              <button onclick="game.withdrawHedgeFundCapital('${biz.instanceId}', 5000000000)" class="btn-press py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-[11px]">
                - Tarik 5 M
              </button>
              <button onclick="game.withdrawHedgeFundCapital('${biz.instanceId}', 25000000000)" class="btn-press py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-[11px]">
                - Tarik 25 M
              </button>
            </div>
          </div>

          <!-- Syarat Ekspansi Level Hedge Fund -->
          <div class="glass-panel p-4 rounded-2xl border ${isAumMet ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-amber-500/40 bg-amber-500/5'} space-y-2 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-bold ${isAumMet ? 'text-emerald-400' : 'text-amber-300'}">
                ${isAumMet ? '✅' : '📋'} Syarat Ekspansi Level ${biz.level + 1}
              </span>
              <span class="font-mono font-bold ${isAumMet ? 'text-emerald-400' : 'text-amber-400'}">${aumPct}%</span>
            </div>
            <div class="flex justify-between text-[11px]">
              <span class="text-slate-400">Target Total AUM:</span>
              <span class="font-bold text-white">${this.formatMoney(reqAum)}</span>
            </div>
            <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div class="h-full ${isAumMet ? 'bg-emerald-400' : 'bg-amber-400'} transition-all" style="width: ${aumPct}%"></div>
            </div>
            <div class="text-[11px] text-slate-400">
              ${isAumMet
                ? '✓ Target Total AUM tercapai! Anda dapat menaikkan skala Hedge Fund.'
                : `💡 Butuh tambahan AUM ${this.formatCompact(reqAum - hf.totalAum)} lagi (dari dana investor otomatis atau setor modal sendiri).`}
            </div>
          </div>

          ${upgradeHtml}
        `;
      } else {
        // SUB-TAB 2: PILIHAN STRATEGI HEDGE FUND
        const strategiesList = (typeof HEDGE_FUND_STRATEGIES !== 'undefined' ? HEDGE_FUND_STRATEGIES : []).map(strat => {
          const isCurrent = strat.id === hf.strategy.id;
          const isUnlocked = (biz.level || 1) >= strat.minLevel;
          return `
            <div class="glass-panel p-3.5 rounded-2xl border ${isCurrent ? 'border-emerald-500 bg-emerald-500/10' : (isUnlocked ? 'border-slate-800' : 'border-slate-800/70 opacity-75')} space-y-2 text-xs">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center gap-2.5">
                  <span class="text-2xl">${strat.icon}</span>
                  <div>
                    <div class="font-black text-white text-xs flex items-center gap-1.5 flex-wrap">
                      <span>${strat.name}</span>
                      <span class="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] text-amber-300 font-bold">${strat.riskLabel}</span>
                    </div>
                    <div class="text-[10px] text-slate-400 mt-0.5">${strat.desc}</div>
                  </div>
                </div>
              </div>
              <div class="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-slate-950 border border-slate-800/80 text-[10px] text-center">
                <div>
                  <span class="text-slate-400 block">Mgmt Fee</span>
                  <strong class="text-blue-400">${(strat.mgmtFeeHourly * 100).toFixed(2)}%/j</strong>
                </div>
                <div>
                  <span class="text-slate-400 block">Yield Modal GP</span>
                  <strong class="text-emerald-400">${(strat.ownYield * 100).toFixed(1)}%/j</strong>
                </div>
                <div>
                  <span class="text-slate-400 block">Minat Investor</span>
                  <strong class="text-amber-300">${strat.aumGrowthMult}x</strong>
                </div>
              </div>
              ${isCurrent ? `
                <button disabled class="w-full py-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-black text-xs">
                  ✓ Strategi Sedang Aktif
                </button>
              ` : (isUnlocked ? `
                <button onclick="game.setHedgeFundStrategy('${biz.instanceId}', '${strat.id}')" class="btn-press w-full py-2 rounded-xl bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-white border border-slate-700 font-bold text-xs transition">
                  Terapkan Strategi Ini
                </button>
              ` : `
                <button disabled class="w-full py-2 rounded-xl bg-slate-900 text-amber-400 border border-amber-500/30 font-bold text-xs cursor-not-allowed">
                  🔒 Membutuhkan Hedge Fund Level ${strat.minLevel}
                </button>
              `)}
            </div>
          `;
        }).join('');

        hfTabContent = `
          <div class="mb-2">
            <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400">Pilih Strategi Pengelolaan Dana</h4>
            <p class="text-[11px] text-slate-400">Strategi menentukan potensi imbal hasil, volatilitas alpha pasar, dan kecepatan masuknya dana investor (LP).</p>
          </div>
          <div class="space-y-2.5">
            ${strategiesList}
          </div>
        `;
      }

      specificSectionHtml = `
        <div class="space-y-3">
          <!-- Overview Card Hedge Fund -->
          <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="text-2xl">${tier.icon || '📊'}</span>
                <div>
                  <div class="text-[10px] text-indigo-300 font-bold uppercase">Level ${biz.level} • ${tier.title}</div>
                  <div class="font-black text-white text-sm">Total AUM: ${this.formatCompact(hf.totalAum)}</div>
                </div>
              </div>
              <div class="text-right">
                <span class="text-[10px] text-slate-400 block">Strategi Aktif</span>
                <span class="text-xs font-bold text-emerald-400">${hf.strategy.icon} ${hf.strategy.name}</span>
              </div>
            </div>
          </div>

          <!-- Sub-Tab Switcher Hedge Fund -->
          <div class="flex items-center gap-1.5 p-1 bg-slate-900/90 rounded-xl border border-slate-800">
            <button onclick="game.setDetailSubTab('fund_ops')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'fund_ops' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>💼 Modal & Ekspansi</span>
            </button>
            <button onclick="game.setDetailSubTab('strategies')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'strategies' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>🎯 Strategi Trading</span>
            </button>
          </div>

          ${hfTabContent}
        </div>
      `;
    }

    // DETAIL: SOFTWARE HOUSE / GAME STUDIO (TECH)
    else if (sector.isTech || biz.sectorId === 'tech') {
      if (!['projects', 'team', 'office'].includes(this.detailSubTab)) {
        this.detailSubTab = 'projects';
      }

      const totalEmployees = this.getTechTotalEmployees(biz);
      const workstations = biz.workstations || 15;
      const hourlySalary = this.getTechHourlySalaries(biz);
      const activeProject = biz.activeProject;
      const isProjectRunning = !!activeProject && !activeProject.completed;
      const isProjectReady = !!activeProject && activeProject.completed;
      const isOfficeUpgrading = !!biz.officeUpgradeInProgress;

      let techTabContent = '';

      // SUB-TAB 1: PROYEK SOFTWARE (11 PROYEK)
      if (this.detailSubTab === 'projects') {
        let activeProjectCardHtml = '';
        if (isProjectReady) {
          activeProjectCardHtml = `
            <div class="p-3.5 rounded-2xl bg-emerald-500/10 border-2 border-emerald-500 text-xs shadow-lg space-y-2 mb-3">
              <div class="flex items-center justify-between">
                <span class="font-black text-emerald-400 flex items-center gap-1.5 text-sm">
                  <span>🎉</span> Pengerjaan Proyek Selesai!
                </span>
                <span class="text-[10px] px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-black uppercase tracking-wider">
                  Siap Klaim
                </span>
              </div>
              <div class="bg-slate-950/70 p-2.5 rounded-xl border border-emerald-500/30 flex items-center justify-between">
                <div>
                  <div class="font-bold text-white text-xs">${activeProject.name}</div>
                  <div class="text-[11px] text-slate-400">Honor Proyek Selesai Divalidasi</div>
                </div>
                <div class="font-black text-emerald-400 font-mono text-sm">${this.formatMoney(activeProject.reward)}</div>
              </div>
              <p class="text-[11px] text-slate-300">
                Uang pembayaran proyek tidak akan masuk ke kas sebelum Anda menekan tombol klaim di bawah ini.
              </p>
              <button onclick="game.claimTechProject('${biz.instanceId}')" class="btn-press w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/30 flex items-center justify-center gap-1.5">
                <span>💰 Klaim Hasil Proyek (${this.formatMoney(activeProject.reward)})</span>
              </button>
            </div>
          `;
        } else if (isProjectRunning) {
          const remSec = Math.max(0, Math.ceil((activeProject.endTime - Date.now()) / 1000));
          const startTime = activeProject.startTime || Date.now();
          const endTime = activeProject.endTime || (Date.now() + 1000);
          const progress = Math.min(100, Math.max(0, ((Date.now() - startTime) / (endTime - startTime)) * 100));

          activeProjectCardHtml = `
            <div class="p-3.5 rounded-2xl bg-purple-500/10 border border-purple-500/40 text-xs shadow-lg space-y-2 mb-3">
              <div class="flex items-center justify-between">
                <span class="font-bold text-purple-300 flex items-center gap-1.5">
                  <span class="upgrade-pulsing-badge">💻</span> Proyek Sedang Dikerjakan Tim
                </span>
                <span data-biz-timer="${activeProject.endTime}" class="font-mono font-bold text-purple-400">
                  ${this.formatDuration(remSec)}
                </span>
              </div>
              <div class="bg-slate-950/70 p-2.5 rounded-xl border border-purple-500/20 flex items-center justify-between">
                <div>
                  <div class="font-bold text-white text-xs">${activeProject.name}</div>
                  <div class="text-[11px] text-slate-400">Imbalan Kontrak Saat Selesai</div>
                </div>
                <div class="font-black text-purple-300 font-mono text-xs">${this.formatMoney(activeProject.reward)}</div>
              </div>
              <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div data-biz-progress data-biz-start="${startTime}" data-biz-end="${endTime}" class="h-full bg-gradient-to-r from-purple-500 to-pink-500 progress-striped" style="width: ${progress}%"></div>
              </div>
              <div class="text-[10px] text-slate-400 flex items-center justify-between">
                <span>⏱️ Waktu Pengerjaan Real-Time</span>
                <span>Gaji Karyawan Tetap Dibayar: -${this.formatCompact(hourlySalary)}/jam</span>
              </div>
            </div>
          `;
        } else {
          activeProjectCardHtml = `
            <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs mb-3 flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="text-xl">💤</span>
                <div>
                  <div class="font-bold text-slate-300">Belum Ada Proyek Aktif</div>
                  <div class="text-[11px] text-slate-500">Pilih salah satu kontrak proyek di katalog bawah untuk mulai menghasilkan uang.</div>
                </div>
              </div>
              <span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-semibold">Idle</span>
            </div>
          `;
        }

        // Render Catalog of 11 Projects
        const projectsListHtml = TECH_PROJECTS_CATALOG.map((proj, idx) => {
          const reqDev = proj.req.dev || 0;
          const reqLead = proj.req.lead || 0;
          const reqDes = proj.req.designer || 0;
          const reqTest = proj.req.tester || 0;

          const curDev = biz.employees?.dev || 0;
          const curLead = biz.employees?.lead || 0;
          const curDes = biz.employees?.designer || 0;
          const curTest = biz.employees?.tester || 0;

          const hasDev = curDev >= reqDev;
          const hasLead = curLead >= reqLead;
          const hasDes = curDes >= reqDes;
          const hasTest = curTest >= reqTest;
          const isEligible = hasDev && hasLead && hasDes && hasTest;

          let btnHtml = '';
          if (activeProject) {
            btnHtml = `
              <button disabled class="w-full py-2 rounded-xl bg-slate-800 text-slate-500 font-bold text-xs cursor-not-allowed border border-slate-700/50">
                Sedang Mengerjakan Proyek Lain
              </button>
            `;
          } else if (!isEligible) {
            btnHtml = `
              <button disabled class="w-full py-2 rounded-xl bg-slate-800 text-rose-400 font-bold text-xs cursor-not-allowed border border-rose-500/20">
                ⚠️ Karyawan Belum Cukup (Cek Syarat Tim)
              </button>
            `;
          } else {
            btnHtml = `
              <button onclick="game.startTechProject('${biz.instanceId}', '${proj.id}')" class="btn-press w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1.5">
                <span>🚀 Ambil Kontrak Proyek • ⏱️ ${this.formatDuration(proj.durationSeconds)}</span>
              </button>
            `;
          }

          return `
            <div class="glass-panel p-3.5 rounded-2xl border ${isEligible ? 'border-slate-800 hover:border-emerald-500/40' : 'border-slate-800/80 opacity-90'} space-y-2.5 transition">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center gap-2.5">
                  <span class="text-2xl">${proj.icon}</span>
                  <div>
                    <div class="font-black text-white text-xs">${idx + 1}. ${proj.name}</div>
                    <div class="text-[10px] text-slate-400">${proj.desc}</div>
                  </div>
                </div>
              </div>

              <!-- Reward & Durasi -->
              <div class="p-2 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between text-xs">
                <div>
                  <span class="text-[10px] text-slate-400 block">Nilai Honor Proyek:</span>
                  <span class="font-black text-emerald-400 font-mono">${this.formatMoney(proj.reward)}</span>
                </div>
                <div class="text-right">
                  <span class="text-[10px] text-slate-400 block">Waktu Pengerjaan:</span>
                  <span class="font-bold text-amber-400 font-mono">⏱️ ${this.formatDuration(proj.durationSeconds)}</span>
                </div>
              </div>

              <!-- Syarat Karyawan -->
              <div class="space-y-1">
                <div class="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Syarat Tenaga Ahli:</div>
                <div class="grid grid-cols-2 gap-1.5 text-[11px]">
                  <div class="p-1.5 rounded-lg border ${hasDev ? 'bg-emerald-500/5 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/5 border-rose-500/30 text-rose-300'} flex items-center justify-between">
                    <span>👨‍💻 Dev:</span>
                    <span class="font-mono font-bold">${curDev}/${reqDev} ${hasDev ? '✓' : '✗'}</span>
                  </div>
                  <div class="p-1.5 rounded-lg border ${hasLead ? 'bg-emerald-500/5 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/5 border-rose-500/30 text-rose-300'} flex items-center justify-between">
                    <span>👔 Lead:</span>
                    <span class="font-mono font-bold">${curLead}/${reqLead} ${hasLead ? '✓' : '✗'}</span>
                  </div>
                  <div class="p-1.5 rounded-lg border ${hasDes ? 'bg-emerald-500/5 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/5 border-rose-500/30 text-rose-300'} flex items-center justify-between">
                    <span>🎨 Desainer:</span>
                    <span class="font-mono font-bold">${curDes}/${reqDes} ${hasDes ? '✓' : '✗'}</span>
                  </div>
                  <div class="p-1.5 rounded-lg border ${hasTest ? 'bg-emerald-500/5 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/5 border-rose-500/30 text-rose-300'} flex items-center justify-between">
                    <span>🔍 Tester:</span>
                    <span class="font-mono font-bold">${curTest}/${reqTest} ${hasTest ? '✓' : '✗'}</span>
                  </div>
                </div>
              </div>

              <!-- Tombol Aksi -->
              ${btnHtml}
            </div>
          `;
        }).join('');

        techTabContent = `
          ${activeProjectCardHtml}

          <div class="mb-2">
            <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400 mb-0.5">Katalog Kontrak Proyek Software (11 Proyek)</h4>
            <p class="text-[11px] text-slate-400">Pilih proyek sesuai kapasitas karyawan Anda. Semakin besar proyek, semakin besar imbalan dan waktu yang dibutuhkan.</p>
          </div>

          <div class="space-y-3">
            ${projectsListHtml}
          </div>
        `;
      }

      // SUB-TAB 2: TIM & KARYAWAN
      else if (this.detailSubTab === 'team') {
        const occPercent = Math.min(100, Math.round((totalEmployees / workstations) * 100));

        const rolesHtml = TECH_ROLES.map(role => {
          const count = biz.employees?.[role.id] || 0;
          const roleSalary = count * role.salary;
          const canHire1 = totalEmployees + 1 <= workstations && this.state.cash >= role.hireCost;
          const canHire5 = totalEmployees + 5 <= workstations && this.state.cash >= (role.hireCost * 5);
          const canFire1 = count > 0;

          return `
            <div class="glass-panel p-3.5 rounded-2xl border border-slate-800 space-y-2.5">
              <div class="flex items-start justify-between">
                <div class="flex items-center gap-2.5">
                  <span class="text-2xl">${role.icon}</span>
                  <div>
                    <h5 class="font-bold text-white text-xs">${role.name}</h5>
                    <div class="text-[10px] text-slate-400">${role.title} • ${role.desc}</div>
                  </div>
                </div>
                <div class="text-right">
                  <div class="font-mono font-black text-amber-300 text-sm">${count} Orang</div>
                  <div class="text-[10px] text-rose-400 font-mono">-${this.formatCompact(roleSalary)}/jam</div>
                </div>
              </div>

              <div class="p-2 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between text-[11px]">
                <span class="text-slate-400">Gaji: <strong class="text-slate-200">${this.formatCompact(role.salary)}/org/jam</strong></span>
                <span class="text-slate-400">Biaya Rekrut: <strong class="text-emerald-400">${this.formatCompact(role.hireCost)}</strong></span>
              </div>

              <!-- Tombol Rekrut & PHK -->
              <div class="grid grid-cols-3 gap-1.5 pt-0.5">
                <button onclick="game.hireTechEmployee('${biz.instanceId}', '${role.id}', 1)" ${!canHire1 ? 'disabled' : ''} class="btn-press py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 ${
                  canHire1 ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-sm' : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }">
                  <span>+1 Rekrut</span>
                </button>
                <button onclick="game.hireTechEmployee('${biz.instanceId}', '${role.id}', 5)" ${!canHire5 ? 'disabled' : ''} class="btn-press py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 ${
                  canHire5 ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm' : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }">
                  <span>+5 Rekrut</span>
                </button>
                <button onclick="game.fireTechEmployee('${biz.instanceId}', '${role.id}', 1)" ${!canFire1 ? 'disabled' : ''} class="btn-press py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 ${
                  canFire1 ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40' : 'bg-slate-800/50 text-slate-600 cursor-not-allowed border border-slate-800'
                }">
                  <span>PHK -1</span>
                </button>
              </div>
            </div>
          `;
        }).join('');

        techTabContent = `
          <!-- Kapasitas Workstation & Total Gaji -->
          <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5 mb-3">
            <div class="flex items-center justify-between">
              <div>
                <span class="text-[11px] text-slate-400 block font-semibold">Penggunaan Workstation:</span>
                <span class="font-black text-white text-sm">${totalEmployees} / ${workstations} Meja Terisi</span>
              </div>
              <div class="text-right">
                <span class="text-[11px] text-slate-400 block font-semibold">Total Beban Gaji Tim:</span>
                <span class="font-mono font-black text-rose-400 text-sm">-${this.formatMoney(hourlySalary)}/jam</span>
              </div>
            </div>

            <div class="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div class="h-full ${occPercent >= 100 ? 'bg-rose-500' : 'bg-emerald-400'} rounded-full transition-all" style="width: ${occPercent}%"></div>
            </div>

            <div class="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 space-y-1">
              <div class="font-bold flex items-center gap-1">
                <span>⚠️</span> Aturan Penggajian Software House:
              </div>
              <div class="text-slate-300 text-[10px] leading-relaxed">
                Gaji karyawan dipotong otomatis setiap jam game terlepas dari sedang ada proyek aktif atau selesai. Pastikan kas Anda terjaga dan rutin ambil proyek bernilai tinggi! Jika meja kerja penuh, perluas kantor di tab <strong>Kantor & Workstation</strong>.
              </div>
            </div>
          </div>

          <div class="mb-2">
            <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400 mb-0.5">Daftar Divisi & Karyawan</h4>
            <p class="text-[11px] text-slate-400">Atur formasi tim ahli Anda untuk memenuhi persyaratan kontrak proyek bernilai besar.</p>
          </div>

          <div class="space-y-3">
            ${rolesHtml}
          </div>
        `;
      }

      // SUB-TAB 3: KANTOR & WORKSTATION (SMALL / STANDARD / BUSINESS CENTER)
      else if (this.detailSubTab === 'office') {
        let officeRenovationHtml = '';
        if (isOfficeUpgrading) {
          const remSec = Math.max(0, Math.ceil((biz.officeUpgradeEndTime - Date.now()) / 1000));
          const startTime = biz.officeUpgradeStartTime || Date.now();
          const endTime = biz.officeUpgradeEndTime || (Date.now() + 1000);
          const progress = Math.min(100, Math.max(0, ((Date.now() - startTime) / (endTime - startTime)) * 100));

          officeRenovationHtml = `
            <div class="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/40 text-xs shadow-lg space-y-2 mb-3">
              <div class="flex items-center justify-between">
                <span class="font-bold text-amber-300 flex items-center gap-1.5">
                  <span class="upgrade-pulsing-badge">🏗️</span> Renovasi Perluasan Kantor Berjalan
                </span>
                <span data-biz-timer="${biz.officeUpgradeEndTime}" class="font-mono font-bold text-amber-400">
                  ${this.formatDuration(remSec)}
                </span>
              </div>
              <div class="bg-slate-950/70 p-2.5 rounded-xl border border-amber-500/20 flex items-center justify-between text-xs">
                <div>
                  <div class="font-bold text-white">Target: +${biz.officeUpgradeAddedWorkstations} Workstation</div>
                  <div class="text-[10px] text-slate-400">Total baru: ${biz.officeUpgradeTargetWorkstations} Workstation</div>
                </div>
                <span class="text-amber-400 font-bold text-[10px] uppercase">Pengerjaan Kontraktor</span>
              </div>
              <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div data-biz-progress data-biz-start="${startTime}" data-biz-end="${endTime}" class="h-full bg-amber-400 progress-striped" style="width: ${progress}%"></div>
              </div>
              <div class="text-[10px] text-slate-400 text-center">Tukang bangunan sedang memasang cubicle meja kerja & instalasi LAN/Server...</div>
            </div>
          `;
        }

        const officeTypesHtml = TECH_OFFICE_TYPES.map(type => {
          const canAfford = this.state.cash >= type.cost;

          let btnHtml = '';
          if (isOfficeUpgrading) {
            btnHtml = `
              <button disabled class="w-full py-2.5 rounded-xl bg-slate-800 text-slate-500 font-bold text-xs cursor-not-allowed border border-slate-700/50">
                Renovasi Lain Sedang Dikerjakan
              </button>
            `;
          } else if (!canAfford) {
            btnHtml = `
              <button disabled class="w-full py-2.5 rounded-xl bg-slate-800 text-rose-400 font-bold text-xs cursor-not-allowed border border-rose-500/20">
                Dana Tidak Cukup (${this.formatCompact(type.cost)})
              </button>
            `;
          } else {
            btnHtml = `
              <button onclick="game.upgradeOffice('${biz.instanceId}', '${type.id}')" class="btn-press w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1.5">
                <span>🏢 Beli Perluasan (+${type.addedWorkstations} Meja) • ${this.formatCompact(type.cost)}</span>
              </button>
            `;
          }

          return `
            <div class="glass-panel p-3.5 rounded-2xl border border-slate-800 space-y-2.5 hover:border-blue-500/40 transition">
              <div class="flex items-start justify-between">
                <div class="flex items-center gap-2.5">
                  <span class="text-3xl">${type.icon}</span>
                  <div>
                    <h5 class="font-bold text-white text-xs">${type.name}</h5>
                    <div class="text-[10px] text-slate-400">${type.desc}</div>
                  </div>
                </div>
                <div class="text-right">
                  <span class="text-xs font-mono font-black text-emerald-400">+${type.addedWorkstations} Meja</span>
                  <div class="text-[10px] text-amber-400 font-mono">⏱️ ${this.formatDuration(type.durationSeconds)}</div>
                </div>
              </div>

              <div class="p-2 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between text-xs">
                <span class="text-slate-400">Biaya Investasi: <strong class="text-white">${this.formatMoney(type.cost)}</strong></span>
                <span class="text-slate-400">Total Baru: <strong class="text-emerald-300 font-mono">${workstations + type.addedWorkstations} Meja</strong></span>
              </div>

              ${btnHtml}
            </div>
          `;
        }).join('');

        techTabContent = `
          ${officeRenovationHtml}

          <!-- Info Kantor Saat Ini -->
          <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 mb-3">
            <div class="flex items-center justify-between">
              <div>
                <span class="text-[11px] text-slate-400 block font-semibold">Total Workstation Saat Ini:</span>
                <span class="font-black text-white text-sm">${workstations} Workstations</span>
              </div>
              <div class="text-right">
                <span class="text-[11px] text-slate-400 block font-semibold">Sisa Meja Kosong:</span>
                <span class="font-mono font-black text-emerald-400 text-sm">${Math.max(0, workstations - totalEmployees)} Meja</span>
              </div>
            </div>
            <p class="text-[11px] text-slate-400 leading-relaxed">
              Setiap upgrade kantor menambahkan kapasitas workstation secara permanen. Durasi pengerjaan dihitung berdasarkan waktu dunia nyata (minimal 14 menit).
            </p>
          </div>

          <div class="mb-2">
            <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400 mb-0.5">Pilihan Upgrade Ruang Kantor</h4>
            <p class="text-[11px] text-slate-400">Pilih tipe kantor yang ingin Anda sewa dan renovasi untuk menampung lebih banyak developer.</p>
          </div>

          <div class="space-y-3">
            ${officeTypesHtml}
          </div>
        `;
      }

      specificSectionHtml = `
        <div class="space-y-3">
          <!-- Sub-Tab Switcher -->
          <div class="flex items-center gap-1.5 p-1 bg-slate-900/90 rounded-xl border border-slate-800">
            <button onclick="game.setDetailSubTab('projects')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'projects' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>📂 Proyek</span>
              ${isProjectReady ? `<span class="px-1.5 py-0.2 rounded-full text-[9px] bg-emerald-500 text-slate-950 font-black animate-pulse">Klaim</span>` : (isProjectRunning ? `<span class="px-1.5 py-0.2 rounded-full text-[9px] bg-purple-500 text-white font-bold">1</span>` : '')}
            </button>
            <button onclick="game.setDetailSubTab('team')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'team' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>👥 Tim (${totalEmployees}/${workstations})</span>
            </button>
            <button onclick="game.setDetailSubTab('office')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'office' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>🏢 Kantor</span>
              ${isOfficeUpgrading ? `<span class="px-1.5 py-0.2 rounded-full text-[9px] bg-amber-500 text-slate-950 font-black animate-pulse">Renov</span>` : ''}
            </button>
          </div>

          <!-- Konten Sub-Tab Aktif -->
          <div>
            ${techTabContent}
          </div>
        </div>
      `;
    }

    // DETAIL: MASKAPAI PENERBANGAN KOMERSIAL (AIRLINE PER BENUA & INTERNASIONAL)
    else if (sector.isAirline || biz.sectorId === 'airline') {
      if (!['routes', 'international', 'fleet', 'buy_plane', 'maintenance'].includes(this.detailSubTab)) {
        this.detailSubTab = 'routes';
      }

      const stats = this.getAirlineOperatingStats(biz);
      const continents = typeof AIRLINE_CONTINENTS !== 'undefined' ? AIRLINE_CONTINENTS : [];
      const airportsCatalog = typeof AIRLINE_AIRPORTS_CATALOG !== 'undefined' ? AIRLINE_AIRPORTS_CATALOG : [];
      const unlockedContinents = biz.unlockedContinents || [];
      const rentedAirports = biz.rentedAirports || {};
      const airportSignings = biz.airportSignings || {};
      const maxPerCountry = typeof AIRLINE_MAX_RENTED_PER_COUNTRY !== 'undefined' ? AIRLINE_MAX_RENTED_PER_COUNTRY : 3;

      if (!biz.selectedContinentId || !continents.find(c => c.id === biz.selectedContinentId)) {
        biz.selectedContinentId = continents[0] ? continents[0].id : 'asia';
      }
      const activeContinent = continents.find(c => c.id === biz.selectedContinentId) || continents[0];

      let airlineTabContent = '';

      // SUB-TAB 1: BENUA, LISENSI, RENT BANDARA & LAUNCH FLIGHT
      if (this.detailSubTab === 'routes') {
        const continentTabsHtml = continents.map(cont => {
          const isUnlocked = unlockedContinents.includes(cont.id);
          const isSelected = activeContinent && activeContinent.id === cont.id;
          const contAirports = airportsCatalog.filter(a => a.continentId === cont.id && !a.isOriginHub);
          const rentedInCont = contAirports.filter(a => !!rentedAirports[a.id]).length;
          const launchedInCont = contAirports.filter(a => rentedAirports[a.id]?.launched).length;
          const signingInCont = contAirports.filter(a => !!airportSignings[a.id]).length;

          return `
            <button onclick="game.setAirlineContinent('${biz.instanceId}', '${cont.id}')" class="btn-press p-2 rounded-xl border text-left transition ${
              isSelected
                ? 'border-blue-400 bg-blue-500/15 shadow-md shadow-blue-500/10'
                : (isUnlocked ? 'border-slate-800 bg-slate-950/90 hover:border-slate-700' : 'border-slate-800/70 bg-slate-950/50 opacity-85 hover:opacity-100')
            }">
              <div class="flex items-center justify-between gap-1">
                <span class="text-base">${cont.icon}</span>
                <span class="text-[9px] px-1.5 py-0.5 rounded font-black ${
                  isUnlocked
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-slate-800 text-amber-300 border border-amber-500/30'
                }">
                  ${isUnlocked ? `${launchedInCont}/${contAirports.length} Terbang` : '🔒 Lisensi'}
                </span>
              </div>
              <div class="font-bold text-white text-[11px] mt-1 truncate">${cont.name}</div>
              <div class="text-[9px] text-slate-400 flex items-center justify-between mt-0.5">
                <span>${cont.totalHubs} Hubs</span>
                ${signingInCont > 0
                  ? `<span class="text-blue-400 font-bold animate-pulse">${signingInCont} Signing</span>`
                  : (isUnlocked ? `<span>${rentedInCont} Sewa</span>` : `<span>${this.formatCompact(cont.licenseCost)}</span>`)}
              </div>
            </button>
          `;
        }).join('');

        let activeContinentHtml = '';
        if (activeContinent) {
          const isContUnlocked = unlockedContinents.includes(activeContinent.id);
          const contAirports = airportsCatalog.filter(a => a.continentId === activeContinent.id);
          const originHub = contAirports.find(a => a.isOriginHub) || airportsCatalog.find(a => a.id === activeContinent.originHubId);
          const rentableAirports = contAirports.filter(a => !a.isOriginHub);

          if (!isContUnlocked) {
            const canAffordLic = this.state.cash >= activeContinent.licenseCost;
            const previewHubsHtml = contAirports.map(ap => `
              <div class="p-2 rounded-xl bg-slate-950/80 border border-slate-800/80 flex items-center justify-between text-[11px]">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="text-base">${ap.flag}</span>
                  <div class="min-w-0">
                    <div class="font-bold text-white truncate">${ap.code} • ${ap.city}, ${ap.country}</div>
                    <div class="text-[10px] text-slate-400 truncate">${ap.name}</div>
                  </div>
                </div>
                ${ap.isOriginHub
                  ? `<span class="shrink-0 px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[9px] font-black">🛫 Titik Awal</span>`
                  : `<span class="shrink-0 text-[10px] text-emerald-400 font-mono font-bold">+${this.formatCompact(ap.hourlyRevenue)}/j</span>`}
              </div>
            `).join('');

            activeContinentHtml = `
              <div class="glass-panel p-4 rounded-2xl border border-amber-500/30 bg-gradient-to-b from-amber-500/5 to-transparent space-y-3">
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-center gap-2.5">
                    <span class="text-3xl">${activeContinent.icon}</span>
                    <div>
                      <div class="flex items-center gap-1.5">
                        <h4 class="font-black text-white text-sm">Benua ${activeContinent.name}</h4>
                        <span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[9px] font-black">🔒 Terkunci</span>
                      </div>
                      <p class="text-[11px] text-slate-400 mt-0.5">${activeContinent.desc}</p>
                    </div>
                  </div>
                </div>

                <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                  <span class="text-slate-400">Titik Awal Pesawat:</span>
                  <span class="font-bold text-blue-300">${originHub ? `${originHub.flag} ${originHub.code} (${originHub.city})` : '-'}</span>
                </div>

                <div class="space-y-1.5">
                  <div class="text-[10px] uppercase tracking-wider font-extrabold text-slate-400">
                    Daftar ${contAirports.length} Hub/Bandara di ${activeContinent.name}:
                  </div>
                  <div class="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                    ${previewHubsHtml}
                  </div>
                </div>

                <button onclick="game.buyAirlineContinentLicense('${biz.instanceId}', '${activeContinent.id}')" class="btn-press w-full py-3 rounded-xl font-black text-xs transition ${
                  canAffordLic
                    ? 'bg-gradient-to-r from-amber-500 to-emerald-400 hover:brightness-110 text-slate-950 shadow-lg shadow-amber-500/20'
                    : 'bg-slate-800 text-rose-400 border border-rose-500/30'
                }">
                  📜 Beli Lisensi Benua ${activeContinent.name} (${this.formatCompact(activeContinent.licenseCost)})
                </button>
              </div>
            `;
          } else {
            // CONTINENT IS UNLOCKED
            const airportsListHtml = rentableAirports.map((ap, idx) => {
              const apState = rentedAirports[ap.id];
              const signing = airportSignings[ap.id];
              const countryRented = stats.countryRentedCounts[ap.country] || 0;
              const isCountryFull = countryRented >= maxPerCountry;
              const reqPlanesText = (ap.requiredPlanes || []).map(req => {
                const cat = AIRCRAFT_CATEGORIES[req.category] || { shortName: req.category, icon: '✈️' };
                return `${req.count}× ${cat.icon} ${cat.shortName}`;
              }).join(' + ');

              // 1. Sedang Contract Signing
              if (signing) {
                const remSec = Math.max(0, Math.ceil((signing.endTime - Date.now()) / 1000));
                const progress = Math.min(100, Math.max(0, ((Date.now() - signing.startTime) / (signing.endTime - signing.startTime)) * 100));
                return `
                  <div class="glass-panel p-3.5 rounded-2xl border border-blue-500/40 bg-blue-500/5 space-y-2">
                    <div class="flex items-start justify-between gap-2">
                      <div class="flex items-center gap-2.5 min-w-0">
                        <span class="text-2xl shrink-0">${ap.flag}</span>
                        <div class="min-w-0">
                          <div class="flex items-center gap-1.5 flex-wrap">
                            <h5 class="font-black text-white text-xs">${idx + 1}. ${ap.name} (${ap.code})</h5>
                            <span class="text-[9px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 font-bold">📝 Contract Signing</span>
                          </div>
                          <div class="text-[10px] text-slate-400">${ap.city}, ${ap.country} • ${originHub ? originHub.code : 'HUB'} ⇄ ${ap.code} (${ap.distanceKm.toLocaleString('id-ID')} km)</div>
                        </div>
                      </div>
                      <span data-biz-timer="${signing.endTime}" class="font-mono font-black text-blue-400 text-xs shrink-0">${this.formatDuration(remSec)}</span>
                    </div>
                    <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div data-biz-progress data-biz-start="${signing.startTime}" data-biz-end="${signing.endTime}" class="h-full bg-gradient-to-r from-blue-500 to-indigo-400 progress-striped rounded-full" style="width: ${progress}%"></div>
                    </div>
                    <div class="text-[10px] text-slate-300">
                      Menyelesaikan dokumen sewa bandara... Setelah selesai, lakukan <strong>Launch Flight</strong> (${reqPlanesText}) untuk mulai meraih cuan.
                    </div>
                  </div>
                `;
              }

              // 2. Sudah Disewa & Sudah Launch Flight
              if (apState && apState.launched) {
                const rDetail = stats.routeDetails.find(rd => rd.airport.id === ap.id);
                const isOperating = rDetail && rDetail.isOperating;
                const reason = rDetail ? rDetail.reason : 'no_plane';
                const assignedListHtml = (rDetail && rDetail.assignedPlanes ? rDetail.assignedPlanes : []).map(p => {
                  const mod = AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === p.modelId);
                  const statusColor = p.maintenanceInProgress
                    ? 'text-amber-300'
                    : (p.isGrounded ? 'text-rose-400' : 'text-emerald-400');
                  const statusLabel = p.maintenanceInProgress
                    ? '🔧 Maintenance'
                    : (p.isGrounded ? '🔴 Grounded' : '🟢 Mengudara');
                  return `<span class="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-[10px] font-semibold text-slate-200">${mod ? mod.icon + ' ' + mod.name : p.modelId} <strong class="${statusColor}">(${statusLabel})</strong></span>`;
                }).join('');

                return `
                  <div class="glass-panel p-3.5 rounded-2xl border ${isOperating ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-rose-500/40 bg-rose-500/5'} space-y-2.5">
                    <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                      <div class="flex items-center gap-2.5 min-w-0 flex-1">
                        <span class="text-2xl shrink-0">${ap.flag}</span>
                        <div class="min-w-0 flex-1">
                          <div class="flex flex-wrap items-center gap-1.5">
                            <h5 class="font-black text-white text-xs truncate">${idx + 1}. ${ap.name} (${ap.code})</h5>
                            <span class="text-[9px] px-1.5 py-0.5 rounded-full font-black ${
                              isOperating ? 'bg-emerald-500 text-slate-950' : (reason === 'maintenance' ? 'bg-amber-500 text-slate-950' : 'bg-rose-500 text-white')
                            }">
                              ${isOperating ? '🟢 Mengudara' : (reason === 'maintenance' ? '🔧 Maintenance' : '🔴 Grounded')}
                            </span>
                          </div>
                          <div class="text-[10px] text-slate-400">${ap.city}, ${ap.country} • ${originHub ? originHub.code : 'HUB'} ⇄ ${ap.code} (${ap.distanceKm.toLocaleString('id-ID')} km)</div>
                        </div>
                      </div>
                      <div class="text-right shrink-0">
                        <div class="text-xs font-mono font-black ${isOperating ? 'text-emerald-400' : 'text-rose-400'}">
                          ${isOperating ? `+${this.formatMoney(ap.hourlyRevenue)}/jam` : 'Rp 0/jam'}
                        </div>
                        <div class="text-[10px] text-slate-400">${isOperating ? 'Penerbangan Aktif' : 'Pesawat Tidak Siap'}</div>
                      </div>
                    </div>

                    <div class="flex flex-wrap gap-1.5 pt-1">
                      ${assignedListHtml}
                    </div>

                    <div class="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/60">
                      ${!isOperating ? `
                        <button onclick="game.setDetailSubTab('maintenance')" class="btn-press px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px]">
                          🔧 Cek Maintenance Armada
                        </button>
                      ` : `<span class="text-[10px] text-emerald-300 font-semibold">✓ Beroperasi normal</span>`}
                      <button onclick="game.recallAirlineFlight('${biz.instanceId}', '${ap.id}')" class="btn-press px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-bold text-[10px]">
                        🛬 Tarik Armada
                      </button>
                    </div>
                  </div>
                `;
              }

              // 3. Sudah Disewa (Contract Signing Selesai), Belum Launch Flight -> HARUS LAUNCH FLIGHT
              if (apState && !apState.launched) {
                const readiness = this.checkAirportLaunchReadiness(biz, ap);
                const checklistHtml = readiness.details.map(d => {
                  const cat = AIRCRAFT_CATEGORIES[d.category] || { shortName: d.category, icon: '✈️' };
                  return `
                    <div class="flex items-center justify-between text-[11px] p-1.5 rounded-lg ${d.met ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300' : 'bg-rose-500/10 border border-rose-500/30 text-rose-300'}">
                      <span>${cat.icon} ${cat.shortName} Menganggur:</span>
                      <span class="font-mono font-bold">${d.available}/${d.needed} Unit ${d.met ? '✓' : '✗'}</span>
                    </div>
                  `;
                }).join('');

                return `
                  <div class="glass-panel p-3.5 rounded-2xl border border-amber-500/50 bg-amber-500/5 space-y-2.5">
                    <div class="flex items-start justify-between gap-2">
                      <div class="flex items-center gap-2.5 min-w-0">
                        <span class="text-2xl shrink-0">${ap.flag}</span>
                        <div class="min-w-0">
                          <div class="flex items-center gap-1.5 flex-wrap">
                            <h5 class="font-black text-white text-xs">${idx + 1}. ${ap.name} (${ap.code})</h5>
                            <span class="text-[9px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-black">📋 Siap Launch Flight</span>
                          </div>
                          <div class="text-[10px] text-slate-400">${ap.city}, ${ap.country} • ${originHub ? originHub.code : 'HUB'} ⇄ ${ap.code} (${ap.distanceKm.toLocaleString('id-ID')} km)</div>
                        </div>
                      </div>
                      <div class="text-right shrink-0">
                        <div class="text-xs font-mono font-black text-slate-400">Rp 0/jam</div>
                        <div class="text-[10px] text-emerald-400 font-bold">Potensi: +${this.formatCompact(ap.hourlyRevenue)}/j</div>
                      </div>
                    </div>

                    <div class="space-y-1.5">
                      <div class="text-[10px] text-slate-300 font-bold uppercase tracking-wider">Syarat Armada Launch Flight:</div>
                      <div class="space-y-1">
                        ${checklistHtml}
                      </div>
                    </div>

                    <div class="flex gap-2">
                      ${readiness.allMet ? `
                        <button onclick="game.launchAirlineFlight('${biz.instanceId}', '${ap.id}')" class="btn-press flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:brightness-110 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/20">
                          🛫 Launch Flight (+${this.formatCompact(ap.hourlyRevenue)}/jam)
                        </button>
                      ` : `
                        <button onclick="game.setDetailSubTab('fleet')" class="btn-press flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 font-bold text-xs">
                          🛒 Beli Armada yang Dibutuhkan di Tab Armada →
                        </button>
                      `}
                    </div>
                  </div>
                `;
              }

              // 4. Belum Disewa (Tersedia untuk Rent)
              const canAffordRent = this.state.cash >= ap.rentCost;
              let rentBtnHtml = '';
              if (isCountryFull) {
                rentBtnHtml = `
                  <button disabled class="w-full py-2.5 rounded-xl bg-slate-800 text-rose-300 font-bold text-xs cursor-not-allowed border border-rose-500/30">
                    🚫 Batas Negara Tercapai (${countryRented}/${maxPerCountry} Bandara di ${ap.country})
                  </button>
                `;
              } else if (!canAffordRent) {
                rentBtnHtml = `
                  <button disabled class="w-full py-2.5 rounded-xl bg-slate-800 text-rose-400 font-bold text-xs cursor-not-allowed border border-rose-500/20">
                    Dana Sewa Tidak Cukup (${this.formatCompact(ap.rentCost)})
                  </button>
                `;
              } else {
                rentBtnHtml = `
                  <button onclick="game.rentAirlineAirport('${biz.instanceId}', '${ap.id}')" class="btn-press w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-500 hover:brightness-110 text-white font-black text-xs shadow-md shadow-blue-500/20">
                    📝 Rent Bandara (${this.formatCompact(ap.rentCost)}) • Signing ⏱️ ${this.formatDuration(ap.contractDurationSeconds)}
                  </button>
                `;
              }

              return `
                <div class="glass-panel p-3.5 rounded-2xl border border-slate-800/80 space-y-2.5 hover:border-blue-500/40 transition">
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="text-2xl shrink-0">${ap.flag}</span>
                      <div class="min-w-0">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <h5 class="font-black text-white text-xs">${idx + 1}. ${ap.name} (${ap.code})</h5>
                          <span class="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 ${isCountryFull ? 'text-rose-300 border border-rose-500/30' : 'text-slate-300'} font-bold">
                            ${ap.country}: ${countryRented}/${maxPerCountry}
                          </span>
                        </div>
                        <div class="text-[10px] text-slate-400">${ap.city} • Rute ${originHub ? originHub.code : 'HUB'} ⇄ ${ap.code} (${ap.distanceKm.toLocaleString('id-ID')} km)</div>
                      </div>
                    </div>
                  </div>

                  <p class="text-[10px] text-slate-400 leading-relaxed">${ap.desc}</p>

                  <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800/80 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span class="text-[10px] text-slate-400 block">Syarat Launch Flight:</span>
                      <span class="font-bold text-white text-[11px]">${reqPlanesText}</span>
                    </div>
                    <div class="text-right">
                      <span class="text-[10px] text-slate-400 block">Potensi Pendapatan:</span>
                      <span class="font-black text-emerald-400 font-mono">+${this.formatMoney(ap.hourlyRevenue)}/jam</span>
                      <span class="text-[10px] text-amber-400 font-mono block">Biaya Rent: ${this.formatCompact(ap.rentCost)}</span>
                    </div>
                  </div>

                  ${rentBtnHtml}
                </div>
              `;
            }).join('');

            activeContinentHtml = `
              <!-- Hub Titik Awal Benua -->
              ${originHub ? `
                <div class="p-3.5 rounded-2xl bg-gradient-to-r from-blue-600/15 via-indigo-500/10 to-transparent border border-blue-500/40 space-y-1.5 mb-3">
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <span class="text-2xl">${originHub.flag}</span>
                      <div>
                        <div class="text-[10px] text-blue-300 font-black uppercase tracking-wider">🛫 Hub Titik Awal Pesawat (${activeContinent.name})</div>
                        <h4 class="font-black text-white text-xs sm:text-sm">${originHub.name} (${originHub.code})</h4>
                      </div>
                    </div>
                    <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">Aktif</span>
                  </div>
                  <div class="text-[11px] text-slate-300">${originHub.city}, ${originHub.country} — ${originHub.desc}</div>
                </div>
              ` : ''}

              <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 mb-3 flex items-center justify-between gap-2">
                <span>ℹ️ Maksimal <strong>${maxPerCountry} bandara</strong> disewa per negara. Rent → Contract Signing → Launch Flight.</span>
                <span class="shrink-0 font-bold text-blue-300">${rentableAirports.length} Tujuan</span>
              </div>

              <div class="space-y-3">
                ${airportsListHtml}
              </div>
            `;
          }
        }

        airlineTabContent = `
          <div class="mb-3">
            <div class="flex items-center justify-between mb-1.5">
              <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400">Pilih Benua Operasi (${stats.unlockedContinentsCount}/7 Terbuka)</h4>
              <span class="text-[10px] text-slate-400">Max ${maxPerCountry} Bandara/Negara</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              ${continentTabsHtml}
            </div>
          </div>

          ${activeContinentHtml}
        `;
      }

      // SUB-TAB 2: PENERBANGAN INTERNASIONAL (1 HUB UTAMA -> SEMUA NEGARA DI 7 BENUA)
      else if (this.detailSubTab === 'international') {
        const intlCfg = typeof AIRLINE_INTERNATIONAL_CONFIG !== 'undefined'
          ? AIRLINE_INTERNATIONAL_CONFIG
          : { hubAirportId: 'ap_cgk', licenseCost: 1500000000000, desc: '' };
        const intlRoutes = typeof AIRLINE_INTERNATIONAL_ROUTES !== 'undefined' ? AIRLINE_INTERNATIONAL_ROUTES : [];
        const hubAirport = airportsCatalog.find(a => a.id === intlCfg.hubAirportId);
        const contPct = stats.totalContinentsCount > 0 ? Math.min(100, Math.round((stats.unlockedContinentsCount / stats.totalContinentsCount) * 100)) : 0;
        const apPct = stats.totalRentableAirportsCount > 0 ? Math.min(100, Math.round((stats.rentedAirportsCount / stats.totalRentableAirportsCount) * 100)) : 0;

        if (!biz.internationalLicense) {
          const canBuy = stats.canBuyInternationalLicense && this.state.cash >= intlCfg.licenseCost;
          airlineTabContent = `
            <div class="glass-panel p-4 rounded-2xl border border-indigo-500/40 bg-gradient-to-b from-indigo-500/10 to-transparent space-y-3">
              <div class="flex items-start gap-3">
                <span class="text-3xl shrink-0">🌍</span>
                <div>
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <h4 class="font-black text-white text-sm">Penerbangan Internasional</h4>
                    <span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[9px] font-black">🔒 Butuh Lisensi Global</span>
                  </div>
                  <p class="text-[11px] text-slate-300 mt-1 leading-relaxed">${intlCfg.desc}</p>
                </div>
              </div>

              <!-- 1 Hub Utama -->
              <div class="p-3 rounded-xl bg-slate-950 border border-blue-500/30 flex items-center justify-between text-xs">
                <div>
                  <div class="text-[10px] text-blue-300 font-black uppercase">🛫 1 Hub Utama Internasional</div>
                  <div class="font-bold text-white mt-0.5">${hubAirport ? `${hubAirport.flag} ${hubAirport.name} (${hubAirport.code})` : 'CGK - Jakarta'}</div>
                  <div class="text-[10px] text-slate-400">Tujuan: ${intlRoutes.length} Negara di 7 Benua</div>
                </div>
                <span class="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[10px] font-bold shrink-0">Hub Utama</span>
              </div>

              <!-- Syarat Wajib Lisensi Internasional -->
              <div class="space-y-2.5 p-3 rounded-xl bg-slate-950/90 border border-slate-800 text-xs">
                <div class="text-[10px] uppercase font-extrabold tracking-wider text-slate-400">Syarat Membeli Lisensi Internasional</div>

                <div class="space-y-1">
                  <div class="flex items-center justify-between">
                    <span class="${stats.allContinentsUnlocked ? 'text-emerald-400 font-bold' : 'text-slate-300'}">${stats.allContinentsUnlocked ? '✅' : '⬜'} Buka Semua Kawasan (Benua)</span>
                    <span class="font-mono font-bold ${stats.allContinentsUnlocked ? 'text-emerald-400' : 'text-amber-400'}">${stats.unlockedContinentsCount} / ${stats.totalContinentsCount}</span>
                  </div>
                  <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div class="h-full ${stats.allContinentsUnlocked ? 'bg-emerald-400' : 'bg-amber-400'} transition-all" style="width: ${contPct}%"></div>
                  </div>
                </div>

                <div class="space-y-1">
                  <div class="flex items-center justify-between">
                    <span class="${stats.allAirportsRented ? 'text-emerald-400 font-bold' : 'text-slate-300'}">${stats.allAirportsRented ? '✅' : '⬜'} Buka/Sewa Semua Bandara di Semua Kawasan</span>
                    <span class="font-mono font-bold ${stats.allAirportsRented ? 'text-emerald-400' : 'text-amber-400'}">${stats.rentedAirportsCount} / ${stats.totalRentableAirportsCount}</span>
                  </div>
                  <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div class="h-full ${stats.allAirportsRented ? 'bg-emerald-400' : 'bg-amber-400'} transition-all" style="width: ${apPct}%"></div>
                  </div>
                </div>
              </div>

              <button onclick="game.buyAirlineInternationalLicense('${biz.instanceId}')" class="btn-press w-full py-3 rounded-xl font-black text-xs transition ${
                canBuy
                  ? 'bg-gradient-to-r from-indigo-500 via-blue-500 to-emerald-400 hover:brightness-110 text-slate-950 shadow-lg shadow-blue-500/20'
                  : 'bg-slate-800 text-slate-400 border border-slate-700'
              }">
                ${stats.canBuyInternationalLicense
                  ? `🌍 Beli Lisensi Internasional (${this.formatCompact(intlCfg.licenseCost)})`
                  : `🔒 Lengkapi Semua Kawasan & Bandara untuk Lisensi (${this.formatCompact(intlCfg.licenseCost)})`}
              </button>
            </div>
          `;
        } else {
          const intlCardsHtml = intlRoutes.map((route, idx) => {
            const cont = continents.find(c => c.id === route.continentId);
            const rState = (biz.internationalRoutes && biz.internationalRoutes[route.id]) || null;
            const isLaunched = !!(rState && rState.launched);
            const reqPlanesText = (route.requiredPlanes || []).map(req => {
              const cat = AIRCRAFT_CATEGORIES[req.category] || { shortName: req.category, icon: '✈️' };
              return `${req.count}× ${cat.icon} ${cat.shortName}`;
            }).join(' + ');

            if (isLaunched) {
              const rDetail = stats.intlRouteDetails.find(rd => rd.route.id === route.id);
              const isOperating = rDetail && rDetail.isOperating;
              const reason = rDetail ? rDetail.reason : 'no_plane';
              const assignedListHtml = (rDetail && rDetail.assignedPlanes ? rDetail.assignedPlanes : []).map(p => {
                const mod = AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === p.modelId);
                const statusColor = p.maintenanceInProgress ? 'text-amber-300' : (p.isGrounded ? 'text-rose-400' : 'text-emerald-400');
                const statusLabel = p.maintenanceInProgress ? '🔧 Maintenance' : (p.isGrounded ? '🔴 Grounded' : '🟢 Mengudara');
                return `<span class="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-[10px] font-semibold text-slate-200">${mod ? mod.icon + ' ' + mod.name : p.modelId} <strong class="${statusColor}">(${statusLabel})</strong></span>`;
              }).join('');

              return `
                <div class="glass-panel p-3 rounded-2xl border ${isOperating ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-rose-500/40 bg-rose-500/5'} space-y-2">
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0 flex-1">
                      <span class="text-2xl shrink-0">${route.flag}</span>
                      <div class="min-w-0">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <h5 class="font-black text-white text-xs">${idx + 1}. ${route.country} (${route.code})</h5>
                          <span class="text-[9px] px-1.5 py-0.5 rounded-full font-black ${
                            isOperating ? 'bg-emerald-500 text-slate-950' : (reason === 'maintenance' ? 'bg-amber-500 text-slate-950' : 'bg-rose-500 text-white')
                          }">
                            ${isOperating ? '🟢 Aktif' : (reason === 'maintenance' ? '🔧 Maintenance' : '🔴 Grounded')}
                          </span>
                        </div>
                        <div class="text-[10px] text-slate-400">${cont ? cont.name : route.continentId} • CGK ⇄ ${route.code} (${route.distanceKm.toLocaleString('id-ID')} km)</div>
                      </div>
                    </div>
                    <div class="text-right shrink-0">
                      <div class="text-xs font-mono font-black ${isOperating ? 'text-emerald-400' : 'text-rose-400'}">
                        ${isOperating ? `+${this.formatCompact(route.hourlyRevenue)}/j` : 'Rp 0/j'}
                      </div>
                    </div>
                  </div>
                  <div class="flex flex-wrap gap-1">${assignedListHtml}</div>
                  <button onclick="game.recallAirlineInternationalFlight('${biz.instanceId}', '${route.id}')" class="btn-press w-full py-1.5 rounded-xl bg-slate-900 hover:bg-rose-950/40 text-slate-300 hover:text-rose-300 border border-slate-700 text-[10px] font-bold">
                    🛬 Hentikan & Tarik Pesawat
                  </button>
                </div>
              `;
            }

            const readiness = this.checkAirportLaunchReadiness(biz, route);
            return `
              <div class="glass-panel p-3 rounded-2xl border border-slate-800 space-y-2">
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="text-2xl shrink-0">${route.flag}</span>
                    <div class="min-w-0">
                      <h5 class="font-bold text-white text-xs">${idx + 1}. ${route.country} — ${route.city} (${route.code})</h5>
                      <div class="text-[10px] text-slate-400">${cont ? cont.name : route.continentId} • CGK ⇄ ${route.code} (${route.distanceKm.toLocaleString('id-ID')} km)</div>
                    </div>
                  </div>
                  <span class="text-xs font-mono font-black text-emerald-400 shrink-0">+${this.formatCompact(route.hourlyRevenue)}/j</span>
                </div>
                <div class="p-2 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-[10px] gap-2">
                  <span class="text-slate-400">Syarat Pesawat: <strong class="text-white">${reqPlanesText}</strong></span>
                  <span class="font-bold ${readiness.allMet ? 'text-emerald-400' : 'text-amber-400'} shrink-0">${readiness.allMet ? '✓ Siap' : 'Kurang Armada'}</span>
                </div>
                <button onclick="game.launchAirlineInternationalFlight('${biz.instanceId}', '${route.id}')" class="btn-press w-full py-2 rounded-xl font-black text-xs transition ${
                  readiness.allMet
                    ? 'bg-gradient-to-r from-indigo-500 to-emerald-400 text-slate-950 shadow-md shadow-indigo-500/20 hover:brightness-110'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }">
                  ${readiness.allMet ? `🛫 Launch Flight CGK ⇄ ${route.code}` : `⚠️ Butuh ${reqPlanesText} Menganggur`}
                </button>
              </div>
            `;
          }).join('');

          airlineTabContent = `
            <div class="p-3.5 rounded-2xl bg-gradient-to-r from-indigo-600/15 via-blue-500/10 to-transparent border border-indigo-500/40 space-y-1.5 mb-3">
              <div class="flex items-center justify-between">
                <div>
                  <div class="text-[10px] text-indigo-300 font-black uppercase tracking-wider">🛫 1 Hub Utama Penerbangan Internasional</div>
                  <h4 class="font-black text-white text-xs sm:text-sm">${hubAirport ? `${hubAirport.flag} ${hubAirport.name} (${hubAirport.code})` : 'CGK - Jakarta'}</h4>
                </div>
                <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">Lisensi Aktif</span>
              </div>
              <div class="text-[11px] text-slate-300 flex items-center justify-between">
                <span>${stats.intlLaunchedCount}/${intlRoutes.length} Negara Terhubung</span>
                <span class="font-mono font-bold text-emerald-400">+${this.formatCompact(stats.intlGrossRevenue)}/jam</span>
              </div>
            </div>
            <div class="space-y-2.5">
              ${intlCardsHtml}
            </div>
          `;
        }
      }

      // SUB-TAB 3: ARMADA PESAWAT DIMILIKI (TERPISAH SEPERTI TAXI & LOGISTIK)
      else if (this.detailSubTab === 'fleet') {
        const ownedPlanes = biz.planes || [];

        const ownedPlanesHtml = ownedPlanes.map((plane, idx) => {
          const model = AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === plane.modelId);
          if (!model) return '';
          const catInfo = AIRCRAFT_CATEGORIES[model.category] || { name: model.category };
          const isGrounded = plane.isGrounded;
          const maintProg = plane.maintenanceInProgress;
          const maxH = model.maintenanceIntervalHours || 20;
          const leftH = typeof plane.airworthyHoursLeft === 'number' ? plane.airworthyHoursLeft : maxH;
          const airPct = Math.max(0, Math.min(100, (leftH / maxH) * 100));

          const assignedRoute = stats.routeDetails.find(rd => rd.apState.launched && (rd.apState.assignedPlaneIds || []).includes(plane.id));
          const assignedIntl = stats.intlRouteDetails.find(rd => rd.rState.launched && (rd.rState.assignedPlaneIds || []).includes(plane.id));
          const routeBadge = assignedRoute
            ? `🛫 Rute ${assignedRoute.airport.code}`
            : (assignedIntl ? `🌍 Intl ${assignedIntl.route.code}` : '🅿️ Siap Terbang');
          const hasRoute = !!(assignedRoute || assignedIntl);

          let maintStatusBlock = '';
          if (maintProg) {
            const remSec = Math.max(0, Math.ceil((maintProg.endTime - Date.now()) / 1000));
            const progPct = Math.min(100, Math.max(0, ((Date.now() - maintProg.startTime) / (maintProg.endTime - maintProg.startTime)) * 100));
            maintStatusBlock = `
              <div class="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1.5">
                <div class="flex items-center justify-between text-[11px]">
                  <span class="font-bold text-amber-300">🔧 Sedang Maintenance di Hangar...</span>
                  <span data-biz-timer="${maintProg.endTime}" class="font-mono font-bold text-amber-400">${this.formatDuration(remSec)}</span>
                </div>
                <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div data-biz-progress data-biz-start="${maintProg.startTime}" data-biz-end="${maintProg.endTime}" class="h-full bg-amber-400 progress-striped" style="width: ${progPct}%"></div>
                </div>
              </div>
            `;
          } else {
            maintStatusBlock = `
              <div class="space-y-1">
                <div class="flex items-center justify-between text-[10px]">
                  <span class="text-slate-400">Sisa Jam Terbang Sebelum Servis:</span>
                  <span data-plane-airworthy data-biz-id="${biz.instanceId}" data-plane-id="${plane.id}" class="font-mono font-bold ${airPct <= 25 ? 'text-rose-400' : 'text-emerald-400'}">${leftH.toFixed(1)} / ${maxH} Jam</span>
                </div>
                <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div data-plane-airworthy-bar data-biz-id="${biz.instanceId}" data-plane-id="${plane.id}" class="h-full ${airPct <= 25 ? 'bg-rose-500' : 'bg-emerald-400'} transition-all" style="width: ${airPct}%"></div>
                </div>
              </div>
            `;
          }

          return `
            <div class="glass-panel p-3.5 rounded-2xl border ${maintProg ? 'border-amber-500/40 bg-amber-500/5' : (isGrounded ? 'border-rose-500/40 bg-rose-500/5' : 'border-slate-800')} space-y-2">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="text-3xl shrink-0">${model.icon}</span>
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <h5 class="font-bold text-white text-xs truncate">#${idx + 1} ${model.name}</h5>
                      <span class="text-[9px] px-2 py-0.5 rounded-full font-black ${
                        maintProg ? 'bg-amber-500 text-slate-950' : (isGrounded ? 'bg-rose-500 text-white' : (hasRoute ? 'bg-emerald-500 text-slate-950' : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'))
                      }">
                        ${maintProg ? '🔧 Maintenance' : (isGrounded ? '🔴 Grounded' : routeBadge)}
                      </span>
                    </div>
                    <div class="text-[10px] text-slate-400">${catInfo.name} • ${model.manufacturer}</div>
                  </div>
                </div>
                <div class="text-right shrink-0">
                  <span class="text-[10px] text-slate-400 block">Biaya Perawatan:</span>
                  <span class="text-xs font-mono font-bold text-rose-400">-${this.formatCompact(model.maintenanceCost)}/jam</span>
                </div>
              </div>

              ${maintStatusBlock}

              <div class="p-2 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between text-[11px] gap-2">
                <span class="text-slate-400">Kursi: <strong class="text-white">${model.capacity}</strong> • Jangkauan: <strong class="text-white">${model.rangeKm.toLocaleString('id-ID')} km</strong></span>
                ${!maintProg && (isGrounded || leftH < maxH) ? `
                  <button onclick="game.startPlaneMaintenance('${biz.instanceId}', '${plane.id}')" class="btn-press px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] shrink-0">
                    🔧 Servis (${this.formatDuration(model.maintenanceDurationSeconds || 30)})
                  </button>
                ` : (!maintProg ? `<span class="text-emerald-400 font-bold text-[10px] shrink-0">✓ 100% Laik</span>` : '')}
              </div>
              <div class="flex items-center justify-end gap-2 pt-1 border-t border-slate-800/60">
                <button onclick="game.sellAirlinePlane('${biz.instanceId}', '${plane.id}')" class="btn-press px-2.5 py-1 rounded-lg text-[10px] font-bold transition ${
                  hasRoute || maintProg
                    ? 'bg-slate-900 text-slate-500 border border-slate-800'
                    : 'bg-slate-800 hover:bg-rose-900/40 text-slate-300 hover:text-rose-300 border border-slate-700'
                }">
                  ${hasRoute ? '🔒 Sedang Bertugas' : (maintProg ? '🔒 Dalam Servis' : `Jual Pesawat (${this.formatCompact(Math.round(model.price * 0.75))})`)}
                </button>
              </div>
            </div>
          `;
        }).join('');

        airlineTabContent = `
          <!-- Daftar Armada Pesawat Dimiliki -->
          <div>
            <div class="flex items-center justify-between mb-2">
              <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400">Armada Pesawat Dimiliki (${ownedPlanes.length} Unit)</h4>
              <span class="text-[11px] font-mono text-emerald-400 font-bold">${stats.operatingPlanesCount} Laik • ${stats.inMaintenancePlanesCount} Hangar • ${stats.groundedPlanesCount} Grounded</span>
            </div>
            <div class="space-y-2.5">
              ${ownedPlanesHtml.length > 0 ? ownedPlanesHtml : `
                <div class="text-xs text-slate-400 text-center py-6 bg-slate-950 rounded-xl border border-slate-800 space-y-2.5">
                  <div class="text-3xl">✈️</div>
                  <p>Belum ada pesawat di hanggar Anda. Buka tab <strong>Beli Pesawat</strong> untuk membeli armada baru!</p>
                  <button onclick="game.setDetailSubTab('buy_plane')" class="btn-press px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs">
                    🛒 Ke Showroom Pesawat
                  </button>
                </div>
              `}
            </div>
            ${ownedPlanesHtml.length > 0 ? `
              <button onclick="game.setDetailSubTab('buy_plane')" class="btn-press w-full mt-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-emerald-400 border border-emerald-500/30 text-xs font-bold">
                + Beli Pesawat Baru di Showroom
              </button>
            ` : ''}
          </div>
        `;
      }

      // SUB-TAB 4: SHOWROOM PEMBELIAN PESAWAT (TERPISAH SEPERTI TAXI & LOGISTIK)
      else if (this.detailSubTab === 'buy_plane') {
        const showroomHtml = AIRLINE_AIRCRAFT_CATALOG.map(model => {
          const catInfo = AIRCRAFT_CATEGORIES[model.category] || { name: model.category };
          const canAfford = this.state.cash >= model.price;

          return `
            <div class="glass-panel p-3.5 rounded-2xl border border-slate-800 space-y-2.5 hover:border-blue-500/40 transition">
              <div class="flex items-start justify-between">
                <div class="flex items-center gap-2.5">
                  <span class="text-3xl">${model.icon}</span>
                  <div>
                    <h5 class="font-bold text-white text-xs">${model.name}</h5>
                    <div class="text-[10px] text-slate-400">${catInfo.name} • ${model.desc}</div>
                  </div>
                </div>
                <div class="text-right shrink-0">
                  <span class="text-xs font-mono font-black text-white">${this.formatCompact(model.price)}</span>
                  <div class="text-[10px] text-rose-400 font-mono">-${this.formatCompact(model.maintenanceCost)}/j</div>
                </div>
              </div>

              <div class="p-2 rounded-xl bg-slate-950 border border-slate-800/80 grid grid-cols-3 gap-1 text-[10px] text-center">
                <div><span class="text-slate-400 block">Kapasitas</span><strong class="text-white">${model.capacity} Kursi</strong></div>
                <div><span class="text-slate-400 block">Interval Servis</span><strong class="text-blue-300">${model.maintenanceIntervalHours || 20} Jam</strong></div>
                <div><span class="text-slate-400 block">Waktu Hangar</span><strong class="text-amber-300">⏱️ ${this.formatDuration(model.maintenanceDurationSeconds || 30)}</strong></div>
              </div>

              <button onclick="game.buyAirlinePlane('${biz.instanceId}', '${model.id}')" ${!canAfford ? 'disabled' : ''} class="btn-press w-full py-2.5 rounded-xl font-black text-xs transition flex items-center justify-center gap-1.5 ${
                canAfford
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
                  : 'bg-slate-800 text-rose-400 cursor-not-allowed border border-rose-500/20'
              }">
                <span>${canAfford ? `🛒 Beli Armada (${this.formatCompact(model.price)})` : `Dana Tidak Cukup (${this.formatCompact(model.price)})`}</span>
              </button>
            </div>
          `;
        }).join('');

        airlineTabContent = `
          <div>
            <div class="mb-3 p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs">
              <div>
                <h4 class="text-xs uppercase tracking-wider font-extrabold text-white">Showroom Pesawat (${AIRLINE_AIRCRAFT_CATALOG.length} Model)</h4>
                <p class="text-[10px] text-slate-400 mt-0.5">Beli pesawat sesuai syarat Launch Flight benua atau penerbangan internasional.</p>
              </div>
              <div class="text-right shrink-0">
                <span class="text-[10px] text-slate-400 block">Kas Tunai</span>
                <span class="font-mono font-black text-emerald-400">${this.formatCompact(this.state.cash)}</span>
              </div>
            </div>
            <div class="space-y-3">
              ${showroomHtml}
            </div>
          </div>
        `;
      }

      // SUB-TAB 3: PEMELIHARAAN & KELAIKAN (MAINTENANCE)
      else if (this.detailSubTab === 'maintenance') {
        const isAllAirworthy = stats.groundedPlanesCount === 0 && stats.inMaintenancePlanesCount === 0;
        const planes = biz.planes || [];
        const pendingGroundedCount = planes.filter(p => p.isGrounded && !p.maintenanceInProgress).length;

        const planeMaintRows = planes.map((p, idx) => {
          const model = AIRLINE_AIRCRAFT_CATALOG.find(x => x.id === p.modelId);
          if (!model) return '';
          const maxH = model.maintenanceIntervalHours || 20;
          const leftH = typeof p.airworthyHoursLeft === 'number' ? p.airworthyHoursLeft : maxH;
          const pct = Math.max(0, Math.min(100, (leftH / maxH) * 100));
          const maintProg = p.maintenanceInProgress;

          if (maintProg) {
            const remSec = Math.max(0, Math.ceil((maintProg.endTime - Date.now()) / 1000));
            const progPct = Math.min(100, Math.max(0, ((Date.now() - maintProg.startTime) / (maintProg.endTime - maintProg.startTime)) * 100));
            return `
              <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-2 text-xs">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-amber-300">${model.icon} #${idx + 1} ${model.name} (Dalam Perawatan)</span>
                  <span data-biz-timer="${maintProg.endTime}" class="font-mono font-black text-amber-400">${this.formatDuration(remSec)}</span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div data-biz-progress data-biz-start="${maintProg.startTime}" data-biz-end="${maintProg.endTime}" class="h-full bg-amber-400 progress-striped" style="width: ${progPct}%"></div>
                </div>
              </div>
            `;
          }

          return `
            <div class="p-3 rounded-xl bg-slate-950 border ${p.isGrounded ? 'border-rose-500/50' : 'border-slate-800'} space-y-2 text-xs">
              <div class="flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="font-bold text-white truncate">${model.icon} #${idx + 1} ${model.name}</div>
                  <div class="text-[10px] text-slate-400">Durasi Hangar: ⏱️ ${this.formatDuration(model.maintenanceDurationSeconds || 30)} • Biaya Dasar: ${this.formatCompact(model.maintenanceCost)}</div>
                </div>
                <span class="shrink-0 text-[10px] px-2 py-0.5 rounded-full font-black ${p.isGrounded ? 'bg-rose-500 text-white' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'}">
                  ${p.isGrounded ? '🔴 Grounded' : '🟢 Laik'}
                </span>
              </div>
              <div class="space-y-1">
                <div class="flex justify-between text-[10px]">
                  <span class="text-slate-400">Sisa Jam Terbang:</span>
                  <span data-plane-airworthy data-biz-id="${biz.instanceId}" data-plane-id="${p.id}" class="font-mono font-bold ${pct <= 25 ? 'text-rose-400' : 'text-emerald-400'}">${leftH.toFixed(1)} / ${maxH} Jam</span>
                </div>
                <div class="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div data-plane-airworthy-bar data-biz-id="${biz.instanceId}" data-plane-id="${p.id}" class="h-full ${pct <= 25 ? 'bg-rose-500' : 'bg-emerald-400'} transition-all" style="width: ${pct}%"></div>
                </div>
              </div>
              ${p.isGrounded || leftH < maxH ? `
                <button onclick="game.startPlaneMaintenance('${biz.instanceId}', '${p.id}')" class="btn-press w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px]">
                  🔧 Mulai Maintenance Hangar (⏱️ ${this.formatDuration(model.maintenanceDurationSeconds || 30)})
                </button>
              ` : ''}
            </div>
          `;
        }).join('');

        airlineTabContent = `
          <!-- Status Kelaikan Terbang (Airworthiness) -->
          <div class="p-3.5 rounded-2xl ${isAllAirworthy ? 'bg-emerald-500/10 border border-emerald-500/40' : 'bg-rose-500/10 border-2 border-rose-500'} space-y-2.5 mb-3">
            <div class="flex items-center justify-between">
              <span class="font-black text-sm flex items-center gap-1.5 ${isAllAirworthy ? 'text-emerald-400' : 'text-amber-300'}">
                <span>${isAllAirworthy ? '🛡️' : '🔧'}</span>
                ${isAllAirworthy
                  ? 'Seluruh Armada Laik Terbang (100% Airworthy)'
                  : `${stats.groundedPlanesCount} Grounded • ${stats.inMaintenancePlanesCount} Dalam Maintenance`}
              </span>
            </div>

            <p class="text-[11px] text-slate-300 leading-relaxed">
              Setiap pesawat memiliki interval jam terbang. Saat Auto-Maintenance aktif, biaya servis dipotong per jam game dan masa laik terbang diperpanjang otomatis. Jika Auto-Maintenance dimatikan atau kas kurang, pesawat akan Grounded saat jam terbang habis dan harus menjalani servis di hangar.
            </p>

            ${pendingGroundedCount > 0 ? `
              <button onclick="game.payAirlineMaintenance('${biz.instanceId}')" class="btn-press w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-400 hover:brightness-110 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2">
                <span>🔧 Servis Semua Pesawat Grounded (${this.formatMoney(stats.groundedMaintenanceBill)})</span>
              </button>
            ` : ''}
          </div>

          <!-- Pengaturan Otomatis Bayar Perawatan -->
          <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 mb-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <span class="font-bold text-white text-xs">Sistem Auto-Maintenance Armada</span>
                <div class="text-[10px] text-slate-400">Aktif: potong biaya per jam & perpanjang masa terbang otomatis. Nonaktif: jam terbang terus berkurang hingga Grounded.</div>
              </div>
              <button onclick="game.toggleAirlineAutoMaintenance('${biz.instanceId}')" class="btn-press px-3 py-1.5 rounded-xl font-black text-xs shrink-0 ${
                biz.autoMaintenance !== false
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-400 border border-slate-700'
              }">
                ${biz.autoMaintenance !== false ? '✓ Aktif' : 'Nonaktif'}
              </button>
            </div>
          </div>

          <!-- Daftar Waktu Maintenance Per Pesawat -->
          <div class="space-y-2 mb-3">
            <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400">Jadwal & Waktu Maintenance Pesawat</h4>
            ${planeMaintRows}
          </div>

          <!-- Ringkasan Biaya Pemeliharaan -->
          <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
            <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400">Ringkasan Beban Pemeliharaan</h4>
            <div class="flex justify-between items-center text-xs pb-1.5 border-b border-slate-800/80">
              <span class="text-slate-400">Total Armada Pesawat:</span>
              <span class="font-bold text-white">${stats.totalPlanes} Unit Pesawat</span>
            </div>
            <div class="flex justify-between items-center text-xs pb-1.5 border-b border-slate-800/80">
              <span class="text-slate-400">Beban Perawatan Aktif:</span>
              <span class="font-mono font-black text-rose-400">-${this.formatMoney(stats.totalMaintenanceCost)}/jam</span>
            </div>
            <div class="flex justify-between items-center text-xs">
              <span class="text-slate-400">Estimasi Laba Bersih Maskapai:</span>
              <span class="font-mono font-black text-emerald-400">+${this.formatMoney(stats.netRevenue)}/jam</span>
            </div>
          </div>
        `;
      }

      specificSectionHtml = `
        <div class="space-y-3">
          <!-- Overview Card -->
          <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
            <div class="flex items-center justify-between">
              <div>
                <span class="text-[11px] text-slate-400 block font-semibold">Armada Pesawat:</span>
                <span class="font-black text-white text-sm">${stats.operatingPlanesCount} / ${stats.totalPlanes} Pesawat Laik Terbang</span>
              </div>
              <div class="text-right">
                <span class="text-[11px] text-slate-400 block font-semibold">Laba Bersih Maskapai:</span>
                <span class="font-mono font-black ${stats.netRevenue > 0 ? 'text-emerald-400' : 'text-slate-400'} text-sm">
                  ${stats.netRevenue > 0 ? '+' + this.formatMoney(stats.netRevenue) + '/jam' : 'Rp 0/jam'}
                </span>
              </div>
            </div>
            <div class="text-[10px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-800/80">
              <span>Omzet Tiket: +${this.formatCompact(stats.grossRevenue)}/j</span>
              <span class="text-rose-400">Servis: -${this.formatCompact(stats.totalMaintenanceCost)}/j</span>
              <span class="text-blue-300">${stats.unlockedContinentsCount}/7 Benua • ${stats.operatingRoutesCount} Terbang</span>
            </div>
          </div>

          <!-- Sub-Tab Switcher (Terpisah seperti Taxi & Logistik + Internasional) -->
          <div class="grid grid-cols-3 sm:grid-cols-5 gap-1 p-1 bg-slate-900/90 rounded-xl border border-slate-800">
            <button onclick="game.setDetailSubTab('routes')" class="py-1.5 px-1 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'routes' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>🌐 Benua</span>
              ${stats.signingCount > 0 ? `<span class="px-1 rounded-full text-[9px] bg-blue-500 text-white font-bold animate-pulse">${stats.signingCount}</span>` : ''}
            </button>
            <button onclick="game.setDetailSubTab('international')" class="py-1.5 px-1 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'international' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>🌍 Intl</span>
              <span class="px-1 rounded-full text-[9px] ${stats.internationalLicense ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-amber-300'} font-bold">${stats.internationalLicense ? stats.intlLaunchedCount : '🔒'}</span>
            </button>
            <button onclick="game.setDetailSubTab('fleet')" class="py-1.5 px-1 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'fleet' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>✈️ Armada</span>
              <span class="px-1 rounded-full text-[9px] ${this.detailSubTab === 'fleet' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'} font-black">${stats.totalPlanes}</span>
            </button>
            <button onclick="game.setDetailSubTab('buy_plane')" class="py-1.5 px-1 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'buy_plane' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>🛒 Beli</span>
            </button>
            <button onclick="game.setDetailSubTab('maintenance')" class="py-1.5 px-1 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'maintenance' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>🔧 Servis</span>
              ${(stats.groundedPlanesCount + stats.inMaintenancePlanesCount) > 0 ? `<span class="px-1 rounded-full text-[9px] bg-rose-500 text-white font-bold animate-pulse">${stats.groundedPlanesCount + stats.inMaintenancePlanesCount}</span>` : ''}
            </button>
          </div>

          <!-- Konten Sub-Tab Aktif -->
          <div>
            ${airlineTabContent}
          </div>
        </div>
      `;
    }

    // DETAIL: INDUSTRI MINYAK & GAS (OIL & GAS)
    else if (sector.isOil || biz.sectorId === 'oil') {
      if (!['contracts', 'facilities'].includes(this.detailSubTab)) {
        this.detailSubTab = 'contracts';
      }

      const stats = this.getOilProductionStats(biz);
      const signedContracts = biz.contracts || [];
      const signedCount = signedContracts.length;
      const isSigning = !!biz.contractSigningInProgress;
      const nextContract = signedCount < OIL_CONTRACTS_CATALOG.length ? OIL_CONTRACTS_CATALOG[signedCount] : null;

      let oilTabContent = '';

      if (this.detailSubTab === 'contracts') {
        // 1. Signed Contracts List
        const signedContractsHtml = signedContracts.map((cId, idx) => {
          const cDef = OIL_CONTRACTS_CATALOG.find(c => c.id === cId);
          if (!cDef) return '';
          return `
            <div class="p-3.5 rounded-2xl bg-slate-950/90 border border-emerald-500/30 space-y-2 mb-2.5">
              <div class="flex items-start justify-between">
                <div class="flex items-center gap-2.5">
                  <span class="text-2xl">${cDef.badge || '🛢️'}</span>
                  <div>
                    <div class="flex items-center gap-1.5">
                      <h5 class="font-bold text-white text-xs">${cDef.title}</h5>
                      <span class="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">#${idx + 1} Aktif</span>
                    </div>
                    <div class="text-[10px] text-slate-400">Mitra: <strong class="text-slate-300">${cDef.partner}</strong> (${cDef.country})</div>
                  </div>
                </div>
                <div class="text-right">
                  <span class="text-xs font-mono font-black text-emerald-400">+${this.formatCompact(cDef.revenuePerHour)}/jam</span>
                  <div class="text-[10px] text-slate-400">Suplai Rutin</div>
                </div>
              </div>
              <div class="p-2 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-[11px] text-slate-300">
                <span>Pasokan: <strong>${cDef.reqOilBbl.toLocaleString('id-ID')} Bbl/j</strong> & <strong>${cDef.reqGasBoe.toLocaleString('id-ID')} BOE/j</strong></span>
                <span class="text-emerald-400 font-bold">✓ Kontrak Sah</span>
              </div>
            </div>
          `;
        }).join('');

        // 2. Next Target Contract Card (HANYA SATU KONTRAK BERIKUTNYA, TIDAK DI-LIST SEMUANYA)
        let nextContractHtml = '';
        if (nextContract) {
          const reqOilMet = stats.totalOilBblPerHour >= nextContract.reqOilBbl;
          const reqGasMet = stats.totalGasBoePerHour >= nextContract.reqGasBoe;
          const oilPct = Math.min(100, Math.round((stats.totalOilBblPerHour / nextContract.reqOilBbl) * 100));
          const gasPct = Math.min(100, Math.round((stats.totalGasBoePerHour / nextContract.reqGasBoe) * 100));
          const canAffordFee = this.state.cash >= nextContract.tenderFee;
          const allReqsMet = reqOilMet && reqGasMet && canAffordFee;

          nextContractHtml = `
            <div class="glass-panel p-4 rounded-2xl border-2 ${allReqsMet ? 'border-amber-500/60 bg-gradient-to-b from-amber-500/10 to-transparent shadow-lg shadow-amber-500/10' : 'border-slate-800 bg-slate-950/80'} space-y-3">
              <div class="flex items-start justify-between">
                <div class="flex items-center gap-2.5">
                  <span class="text-3xl">${nextContract.badge || '📑'}</span>
                  <div>
                    <div class="flex items-center gap-1.5">
                      <span class="text-[10px] font-bold uppercase tracking-wider text-amber-400">Target Kontrak #${signedCount + 1}</span>
                    </div>
                    <h5 class="font-extrabold text-white text-sm">${nextContract.title}</h5>
                    <div class="text-[11px] text-slate-300">Mitra: <strong class="text-white">${nextContract.partner}</strong> (${nextContract.country})</div>
                  </div>
                </div>
                <div class="text-right">
                  <span class="text-xs font-mono font-black text-emerald-400">+${this.formatMoney(nextContract.revenuePerHour)}/jam</span>
                  <div class="text-[10px] text-slate-400">Tambahan Cuan</div>
                </div>
              </div>

              <p class="text-[11px] text-slate-300 leading-relaxed bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
                ${nextContract.desc}
              </p>

              <!-- Syarat Kuota Pasokan -->
              <div class="space-y-2 pt-1">
                <div class="flex items-center justify-between text-xs">
                  <span class="text-slate-400">1. Kuota Minyak Bumi:</span>
                  <span class="font-mono font-bold ${reqOilMet ? 'text-emerald-400' : 'text-amber-400'}">
                    ${stats.totalOilBblPerHour.toLocaleString('id-ID')} / ${nextContract.reqOilBbl.toLocaleString('id-ID')} Bbl/jam ${reqOilMet ? '✓' : ''}
                  </span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="h-full ${reqOilMet ? 'bg-emerald-400' : 'bg-amber-400'} transition-all" style="width: ${oilPct}%"></div>
                </div>

                <div class="flex items-center justify-between text-xs pt-1">
                  <span class="text-slate-400">2. Kuota Gas Bumi:</span>
                  <span class="font-mono font-bold ${reqGasMet ? 'text-emerald-400' : 'text-amber-400'}">
                    ${stats.totalGasBoePerHour.toLocaleString('id-ID')} / ${nextContract.reqGasBoe.toLocaleString('id-ID')} BOE/jam ${reqGasMet ? '✓' : ''}
                  </span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="h-full ${reqGasMet ? 'bg-emerald-400' : 'bg-amber-400'} transition-all" style="width: ${gasPct}%"></div>
                </div>
              </div>

              <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1 text-xs">
                <div class="flex justify-between items-center">
                  <span class="text-slate-400">Biaya Administrasi & Tender:</span>
                  <span class="font-mono font-bold ${canAffordFee ? 'text-white' : 'text-rose-400'}">${this.formatMoney(nextContract.tenderFee)}</span>
                </div>
                <div class="flex justify-between items-center text-[11px]">
                  <span class="text-slate-400">Durasi Negosiasi & Legalisasi:</span>
                  <span class="font-mono font-bold text-amber-400">⏱️ ${this.formatDuration(nextContract.durationSeconds)}</span>
                </div>
              </div>

              ${isSigning ? `
                <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-2">
                  <div class="flex items-center justify-between text-xs">
                    <span class="text-amber-300 font-bold flex items-center gap-1.5">
                      <span class="upgrade-pulsing-badge">📜</span>
                      Proses Tender & Negosiasi Sedang Berjalan...
                    </span>
                    <span class="font-mono font-bold text-amber-400" data-biz-timer="${biz.contractSigningInProgress.endTime}">
                      ${this.formatDuration(Math.max(0, Math.ceil((biz.contractSigningInProgress.endTime - Date.now()) / 1000)))}
                    </span>
                  </div>
                  <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div class="h-full bg-amber-400 progress-striped rounded-full" data-biz-progress data-biz-start="${biz.contractSigningInProgress.startTime}" data-biz-end="${biz.contractSigningInProgress.endTime}"></div>
                  </div>
                  <div class="text-[10px] text-slate-400 text-center">Tim legal dan perwakilan mitra sedang memfinalisasi kontrak kerja sama pasokan...</div>
                </div>
              ` : `
                <button onclick="game.signOilContract('${biz.instanceId}')" ${!allReqsMet ? 'disabled' : ''} class="btn-press w-full py-3 rounded-xl font-black text-xs transition flex items-center justify-center gap-1.5 ${
                  allReqsMet
                    ? 'bg-gradient-to-r from-amber-500 to-emerald-400 hover:from-amber-400 hover:to-emerald-300 text-slate-950 shadow-lg shadow-amber-500/20'
                    : 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
                }">
                  <span>${
                    !reqOilMet || !reqGasMet
                      ? '⚠️ Kuota Produksi Belum Cukup (Beli Fasilitas di Tab Fasilitas)'
                      : (!canAffordFee ? '⚠️ Saldo Kas Tidak Cukup untuk Biaya Tender' : `📑 Ajukan Tender & Teken Kontrak (${this.formatDuration(nextContract.durationSeconds)})`)
                  }</span>
                </button>
              `}
            </div>
          `;
        } else {
          nextContractHtml = `
            <div class="p-5 rounded-2xl bg-emerald-500/10 border-2 border-emerald-500 text-center space-y-2 shadow-lg shadow-emerald-500/10">
              <div class="text-3xl">👑</div>
              <h4 class="font-black text-white text-sm">Seluruh Kontrak Migas Strategis Diteken!</h4>
              <p class="text-xs text-slate-300 leading-relaxed">
                Selamat! Perusahaan minyak & gas Anda telah mengamankan seluruh 8 kontrak pasokan energi dengan konglomerat multinasional terkemuka di dunia.
              </p>
            </div>
          `;
        }

        oilTabContent = `
          <!-- Kontrak Berikutnya yang Harus Dicapai -->
          <div class="mb-4">
            <div class="flex items-center justify-between mb-2">
              <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400">Target Kontrak Baru (${signedCount}/${OIL_CONTRACTS_CATALOG.length})</h4>
              <span class="text-[11px] text-slate-400">1 Kontrak Muncul Bertahap</span>
            </div>
            ${nextContractHtml}
          </div>

          <!-- Daftar Kontrak Aktif -->
          <div>
            <div class="flex items-center justify-between mb-2">
              <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400">Kontrak Pasokan Aktif (${signedCount})</h4>
              <span class="text-[11px] font-mono text-emerald-400 font-bold">+${this.formatCompact(stats.totalContractRevenue)}/jam</span>
            </div>
            ${signedContracts.length > 0 ? signedContractsHtml : '<div class="text-xs text-slate-400 text-center py-4 bg-slate-950 rounded-xl border border-slate-800">Belum ada kontrak aktif. Penuhi kuota target di atas dan ajukan tender pertama Anda!</div>'}
          </div>
        `;
      } else if (this.detailSubTab === 'facilities') {
        const totalUnits = (biz.facilities || []).reduce((acc, f) => acc + (f.count || 0), 0);

        const facilitiesHtml = OIL_FACILITIES_CATALOG.map(fac => {
          const owned = (biz.facilities || []).find(f => f.id === fac.id);
          const count = owned ? (owned.count || 0) : 0;
          const canAfford = this.state.cash >= fac.cost;

          return `
            <div class="glass-panel p-3.5 rounded-2xl border border-slate-800 space-y-2.5 hover:border-amber-500/40 transition">
              <div class="flex items-start justify-between">
                <div class="flex items-center gap-2.5">
                  <span class="text-3xl">${fac.icon}</span>
                  <div>
                    <div class="flex items-center gap-1.5">
                      <h5 class="font-bold text-white text-xs">${fac.name}</h5>
                      <span class="text-[9px] px-1.5 py-0.2 rounded font-bold ${count > 0 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-slate-800 text-slate-400'}">${count} Unit</span>
                    </div>
                    <div class="text-[10px] text-slate-400">${fac.desc}</div>
                  </div>
                </div>
                <div class="text-right">
                  <span class="text-xs font-mono font-black text-white">${this.formatCompact(fac.cost)}</span>
                  <div class="text-[10px] text-slate-400">Biaya Bangun</div>
                </div>
              </div>

              <div class="p-2 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between text-[11px]">
                <span class="text-slate-400">Output: <strong class="text-amber-400">+${fac.oilBblPerHour.toLocaleString('id-ID')} Bbl/j</strong></span>
                <span class="text-slate-400">Gas: <strong class="text-blue-400">+${fac.gasBoePerHour.toLocaleString('id-ID')} BOE/j</strong></span>
                <span class="text-slate-400">Total Dimiliki: <strong class="text-white">${count}x</strong></span>
              </div>

              <button onclick="game.buyOilFacility('${biz.instanceId}', '${fac.id}')" ${!canAfford ? 'disabled' : ''} class="btn-press w-full py-2.5 rounded-xl font-black text-xs transition flex items-center justify-center gap-1.5 ${
                canAfford
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                  : 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
              }">
                <span>${canAfford ? `🏗️ Bangun Fasilitas (${this.formatCompact(fac.cost)})` : `Dana Tidak Cukup (${this.formatCompact(fac.cost)})`}</span>
              </button>
            </div>
          `;
        }).join('');

        oilTabContent = `
          <div class="mb-3">
            <div class="flex items-center justify-between mb-1">
              <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400">Katalog Fasilitas Hulu Migas (${OIL_FACILITIES_CATALOG.length} Fasilitas)</h4>
              <span class="text-[11px] text-amber-400 font-bold">${totalUnits} Fasilitas Aktif</span>
            </div>
            <p class="text-[11px] text-slate-400">Bangun fasilitas produksi untuk memperbesar kuota barel minyak dan BOE gas per jam agar lolos tender kontrak pasokan berikutnya.</p>
          </div>
          <div class="space-y-3">
            ${facilitiesHtml}
          </div>
        `;
      }

      specificSectionHtml = `
        <div class="space-y-3">
          <!-- Overview Card -->
          <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
            <div class="flex items-center justify-between">
              <div>
                <span class="text-[11px] text-slate-400 block font-semibold">Total Kapasitas Produksi:</span>
                <span class="font-black text-white text-sm">
                  🛢️ ${stats.totalOilBblPerHour.toLocaleString('id-ID')} Bbl/j • 💨 ${stats.totalGasBoePerHour.toLocaleString('id-ID')} BOE/j
                </span>
              </div>
              <div class="text-right">
                <span class="text-[11px] text-slate-400 block font-semibold">Total Pendapatan:</span>
                <span class="font-mono font-black text-emerald-400 text-sm">
                  +${this.formatMoney(stats.totalHourlyRevenue)}/jam
                </span>
              </div>
            </div>
            <div class="text-[10px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-800/80">
              <span>Dasar Bisnis: +${this.formatCompact(BUSINESS_SECTORS.find(s => s.sectorId === 'oil')?.baseRevenue || 1200000000)}/j</span>
              <span class="text-emerald-400">Kontrak Pasokan: +${this.formatCompact(stats.totalContractRevenue)}/j</span>
              <span class="text-amber-300 font-bold">${signedCount}/${OIL_CONTRACTS_CATALOG.length} Kontrak</span>
            </div>
          </div>

          <!-- Sub-Tab Switcher -->
          <div class="flex items-center gap-1.5 p-1 bg-slate-900/90 rounded-xl border border-slate-800">
            <button onclick="game.setDetailSubTab('contracts')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'contracts' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>📜 Kontrak Suplai (${signedCount}/${OIL_CONTRACTS_CATALOG.length})</span>
              ${isSigning ? `<span class="px-1.5 py-0.2 rounded-full text-[9px] bg-amber-500 text-slate-950 font-bold animate-pulse">Tender</span>` : ''}
            </button>
            <button onclick="game.setDetailSubTab('facilities')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'facilities' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>🏭 Fasilitas Produksi</span>
            </button>
          </div>

          <!-- Konten Sub-Tab Aktif -->
          <div>
            ${oilTabContent}
          </div>
        </div>
      `;
    }

    // DETAIL: PERUSAHAAN TAMBANG MINERAL (MINING)
    else if (sector.isMining || biz.sectorId === 'mining') {
      if (!['contracts', 'facilities'].includes(this.detailSubTab)) {
        this.detailSubTab = 'contracts';
      }

      const stats = this.getMiningProductionStats(biz);
      const signedContracts = biz.contracts || [];
      const signedCount = signedContracts.length;
      const isSigning = !!biz.contractSigningInProgress;
      const nextContract = signedCount < MINING_CONTRACTS_CATALOG.length ? MINING_CONTRACTS_CATALOG[signedCount] : null;

      let miningTabContent = '';

      if (this.detailSubTab === 'contracts') {
        // 1. Signed Contracts List
        const signedContractsHtml = signedContracts.map((cId, idx) => {
          const cDef = MINING_CONTRACTS_CATALOG.find(c => c.id === cId);
          if (!cDef) return '';
          return `
            <div class="p-3.5 rounded-2xl bg-slate-950/90 border border-emerald-500/30 space-y-2 mb-2.5">
              <div class="flex items-start justify-between">
                <div class="flex items-center gap-2.5">
                  <span class="text-2xl">${cDef.badge || '⛏️'}</span>
                  <div>
                    <div class="flex items-center gap-1.5">
                      <h5 class="font-bold text-white text-xs">${cDef.title}</h5>
                      <span class="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">#${idx + 1} Aktif</span>
                    </div>
                    <div class="text-[10px] text-slate-400">Mitra: <strong class="text-slate-300">${cDef.partner}</strong> (${cDef.country})</div>
                  </div>
                </div>
                <div class="text-right">
                  <span class="text-xs font-mono font-black text-emerald-400">+${this.formatCompact(cDef.revenuePerHour)}/jam</span>
                  <div class="text-[10px] text-slate-400">Suplai Rutin</div>
                </div>
              </div>
              <div class="p-2 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-[11px] text-slate-300">
                <span>Pasokan: <strong>${cDef.reqNickelTon.toLocaleString('id-ID')} Ton/j</strong> & <strong>${cDef.reqGoldKg.toLocaleString('id-ID')} Kg/j</strong></span>
                <span class="text-emerald-400 font-bold">✓ Kontrak Sah</span>
              </div>
            </div>
          `;
        }).join('');

        // 2. Next Target Contract Card (HANYA SATU KONTRAK BERIKUTNYA, TIDAK DI-LIST SEMUANYA)
        let nextContractHtml = '';
        if (nextContract) {
          const reqNickelMet = stats.totalNickelTonPerHour >= nextContract.reqNickelTon;
          const reqGoldMet = stats.totalGoldKgPerHour >= nextContract.reqGoldKg;
          const nickelPct = Math.min(100, Math.round((stats.totalNickelTonPerHour / nextContract.reqNickelTon) * 100));
          const goldPct = Math.min(100, Math.round((stats.totalGoldKgPerHour / nextContract.reqGoldKg) * 100));
          const canAffordFee = this.state.cash >= nextContract.tenderFee;
          const allReqsMet = reqNickelMet && reqGoldMet && canAffordFee;

          nextContractHtml = `
            <div class="glass-panel p-4 rounded-2xl border-2 ${allReqsMet ? 'border-amber-500/60 bg-gradient-to-b from-amber-500/10 to-transparent shadow-lg shadow-amber-500/10' : 'border-slate-800 bg-slate-950/80'} space-y-3">
              <div class="flex items-start justify-between">
                <div class="flex items-center gap-2.5">
                  <span class="text-3xl">${nextContract.badge || '📑'}</span>
                  <div>
                    <div class="flex items-center gap-1.5">
                      <span class="text-[10px] font-bold uppercase tracking-wider text-amber-400">Target Kontrak #${signedCount + 1}</span>
                    </div>
                    <h5 class="font-extrabold text-white text-sm">${nextContract.title}</h5>
                    <div class="text-[11px] text-slate-300">Mitra: <strong class="text-white">${nextContract.partner}</strong> (${nextContract.country})</div>
                  </div>
                </div>
                <div class="text-right">
                  <span class="text-xs font-mono font-black text-emerald-400">+${this.formatMoney(nextContract.revenuePerHour)}/jam</span>
                  <div class="text-[10px] text-slate-400">Tambahan Cuan</div>
                </div>
              </div>

              <p class="text-[11px] text-slate-300 leading-relaxed bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
                ${nextContract.desc}
              </p>

              <!-- Syarat Kuota Pasokan Mineral -->
              <div class="space-y-2 pt-1">
                <div class="flex items-center justify-between text-xs">
                  <span class="text-slate-400">1. Kuota Konsentrat Nikel:</span>
                  <span class="font-mono font-bold ${reqNickelMet ? 'text-emerald-400' : 'text-amber-400'}">
                    ${stats.totalNickelTonPerHour.toLocaleString('id-ID')} / ${nextContract.reqNickelTon.toLocaleString('id-ID')} Ton/jam ${reqNickelMet ? '✓' : ''}
                  </span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="h-full ${reqNickelMet ? 'bg-emerald-400' : 'bg-amber-400'} transition-all" style="width: ${nickelPct}%"></div>
                </div>

                <div class="flex items-center justify-between text-xs pt-1">
                  <span class="text-slate-400">2. Kuota Emas Murni:</span>
                  <span class="font-mono font-bold ${reqGoldMet ? 'text-emerald-400' : 'text-amber-400'}">
                    ${stats.totalGoldKgPerHour.toLocaleString('id-ID')} / ${nextContract.reqGoldKg.toLocaleString('id-ID')} Kg/jam ${reqGoldMet ? '✓' : ''}
                  </span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="h-full ${reqGoldMet ? 'bg-emerald-400' : 'bg-amber-400'} transition-all" style="width: ${goldPct}%"></div>
                </div>
              </div>

              <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1 text-xs">
                <div class="flex justify-between items-center">
                  <span class="text-slate-400">Biaya Administrasi & Tender:</span>
                  <span class="font-mono font-bold ${canAffordFee ? 'text-white' : 'text-rose-400'}">${this.formatMoney(nextContract.tenderFee)}</span>
                </div>
                <div class="flex justify-between items-center text-[11px]">
                  <span class="text-slate-400">Durasi Negosiasi & Legalisasi:</span>
                  <span class="font-mono font-bold text-amber-400">⏱️ ${this.formatDuration(nextContract.durationSeconds)}</span>
                </div>
              </div>

              ${isSigning ? `
                <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-2">
                  <div class="flex items-center justify-between text-xs">
                    <span class="text-amber-300 font-bold flex items-center gap-1.5">
                      <span class="upgrade-pulsing-badge">📜</span>
                      Proses Tender & Negosiasi Sedang Berjalan...
                    </span>
                    <span class="font-mono font-bold text-amber-400" data-biz-timer="${biz.contractSigningInProgress.endTime}">
                      ${this.formatDuration(Math.max(0, Math.ceil((biz.contractSigningInProgress.endTime - Date.now()) / 1000)))}
                    </span>
                  </div>
                  <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div class="h-full bg-amber-400 progress-striped rounded-full" data-biz-progress data-biz-start="${biz.contractSigningInProgress.startTime}" data-biz-end="${biz.contractSigningInProgress.endTime}"></div>
                  </div>
                  <div class="text-[10px] text-slate-400 text-center">Pihak auditor dan mitra industri sedang memverifikasi kapasitas tambang...</div>
                </div>
              ` : `
                <button onclick="game.signMiningContract('${biz.instanceId}')" ${!allReqsMet ? 'disabled' : ''} class="btn-press w-full py-3 rounded-xl font-black text-xs transition flex items-center justify-center gap-1.5 ${
                  allReqsMet
                    ? 'bg-gradient-to-r from-amber-500 to-emerald-400 hover:from-amber-400 hover:to-emerald-300 text-slate-950 shadow-lg shadow-amber-500/20'
                    : 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
                }">
                  <span>${
                    !reqNickelMet || !reqGoldMet
                      ? '⚠️ Kuota Produksi Belum Cukup (Beli Fasilitas di Tab Fasilitas)'
                      : (!canAffordFee ? '⚠️ Saldo Kas Tidak Cukup untuk Biaya Tender' : `📑 Ajukan Tender & Teken Kontrak (${this.formatDuration(nextContract.durationSeconds)})`)
                  }</span>
                </button>
              `}
            </div>
          `;
        } else {
          nextContractHtml = `
            <div class="p-5 rounded-2xl bg-emerald-500/10 border-2 border-emerald-500 text-center space-y-2 shadow-lg shadow-emerald-500/10">
              <div class="text-3xl">👑</div>
              <h4 class="font-black text-white text-sm">Seluruh Kontrak Tambang Mineral Diteken!</h4>
              <p class="text-xs text-slate-300 leading-relaxed">
                Selamat! Perusahaan tambang Anda telah mengamankan seluruh 8 kontrak pasokan komoditas strategis dengan raksasa manufaktur dan perbankan sentral dunia.
              </p>
            </div>
          `;
        }

        miningTabContent = `
          <!-- Kontrak Berikutnya yang Harus Dicapai -->
          <div class="mb-4">
            <div class="flex items-center justify-between mb-2">
              <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400">Target Kontrak Baru (${signedCount}/${MINING_CONTRACTS_CATALOG.length})</h4>
              <span class="text-[11px] text-slate-400">1 Kontrak Muncul Bertahap</span>
            </div>
            ${nextContractHtml}
          </div>

          <!-- Daftar Kontrak Aktif -->
          <div>
            <div class="flex items-center justify-between mb-2">
              <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400">Kontrak Pasokan Aktif (${signedCount})</h4>
              <span class="text-[11px] font-mono text-emerald-400 font-bold">+${this.formatCompact(stats.totalContractRevenue)}/jam</span>
            </div>
            ${signedContracts.length > 0 ? signedContractsHtml : '<div class="text-xs text-slate-400 text-center py-4 bg-slate-950 rounded-xl border border-slate-800">Belum ada kontrak aktif. Penuhi kuota target di atas dan ajukan tender pertama Anda!</div>'}
          </div>
        `;
      } else if (this.detailSubTab === 'facilities') {
        const totalUnits = (biz.facilities || []).reduce((acc, f) => acc + (f.count || 0), 0);

        const facilitiesHtml = MINING_FACILITIES_CATALOG.map(fac => {
          const owned = (biz.facilities || []).find(f => f.id === fac.id);
          const count = owned ? (owned.count || 0) : 0;
          const canAfford = this.state.cash >= fac.cost;

          return `
            <div class="glass-panel p-3.5 rounded-2xl border border-slate-800 space-y-2.5 hover:border-amber-500/40 transition">
              <div class="flex items-start justify-between">
                <div class="flex items-center gap-2.5">
                  <span class="text-3xl">${fac.icon}</span>
                  <div>
                    <div class="flex items-center gap-1.5">
                      <h5 class="font-bold text-white text-xs">${fac.name}</h5>
                      <span class="text-[9px] px-1.5 py-0.2 rounded font-bold ${count > 0 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-slate-800 text-slate-400'}">${count} Unit</span>
                    </div>
                    <div class="text-[10px] text-slate-400">${fac.desc}</div>
                  </div>
                </div>
                <div class="text-right">
                  <span class="text-xs font-mono font-black text-white">${this.formatCompact(fac.cost)}</span>
                  <div class="text-[10px] text-slate-400">Biaya Pengadaan</div>
                </div>
              </div>

              <div class="p-2 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between text-[11px]">
                <span class="text-slate-400">Nikel: <strong class="text-amber-400">+${fac.nickelTonPerHour.toLocaleString('id-ID')} Ton/j</strong></span>
                <span class="text-slate-400">Emas: <strong class="text-yellow-400">+${fac.goldKgPerHour.toLocaleString('id-ID')} Kg/j</strong></span>
                <span class="text-slate-400">Total Dimiliki: <strong class="text-white">${count}x</strong></span>
              </div>

              <button onclick="game.buyMiningFacility('${biz.instanceId}', '${fac.id}')" ${!canAfford ? 'disabled' : ''} class="btn-press w-full py-2.5 rounded-xl font-black text-xs transition flex items-center justify-center gap-1.5 ${
                canAfford
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                  : 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
              }">
                <span>${canAfford ? `⛏️ Bangun Fasilitas (${this.formatCompact(fac.cost)})` : `Dana Tidak Cukup (${this.formatCompact(fac.cost)})`}</span>
              </button>
            </div>
          `;
        }).join('');

        miningTabContent = `
          <div class="mb-3">
            <div class="flex items-center justify-between mb-1">
              <h4 class="text-xs uppercase tracking-wider font-extrabold text-slate-400">Katalog Fasilitas Tambang & Pemurnian (${MINING_FACILITIES_CATALOG.length} Fasilitas)</h4>
              <span class="text-[11px] text-amber-400 font-bold">${totalUnits} Fasilitas Aktif</span>
            </div>
            <p class="text-[11px] text-slate-400">Pengadaan armada ekskavator, shaft drilling, dan smelter pemurnian untuk melipatgandakan output nikel & emas per jam demi memenuhi kontrak suplai.</p>
          </div>
          <div class="space-y-3">
            ${facilitiesHtml}
          </div>
        `;
      }

      specificSectionHtml = `
        <div class="space-y-3">
          <!-- Overview Card -->
          <div class="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
            <div class="flex items-center justify-between">
              <div>
                <span class="text-[11px] text-slate-400 block font-semibold">Total Kapasitas Produksi:</span>
                <span class="font-black text-white text-sm">
                  ⛏️ ${stats.totalNickelTonPerHour.toLocaleString('id-ID')} Ton/j • 🪙 ${stats.totalGoldKgPerHour.toLocaleString('id-ID')} Kg/j
                </span>
              </div>
              <div class="text-right">
                <span class="text-[11px] text-slate-400 block font-semibold">Total Pendapatan:</span>
                <span class="font-mono font-black text-emerald-400 text-sm">
                  +${this.formatMoney(stats.totalHourlyRevenue)}/jam
                </span>
              </div>
            </div>
            <div class="text-[10px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-800/80">
              <span>Dasar Bisnis: +${this.formatCompact(BUSINESS_SECTORS.find(s => s.sectorId === 'mining')?.baseRevenue || 2500000000)}/j</span>
              <span class="text-emerald-400">Kontrak Pasokan: +${this.formatCompact(stats.totalContractRevenue)}/j</span>
              <span class="text-amber-300 font-bold">${signedCount}/${MINING_CONTRACTS_CATALOG.length} Kontrak</span>
            </div>
          </div>

          <!-- Sub-Tab Switcher -->
          <div class="flex items-center gap-1.5 p-1 bg-slate-900/90 rounded-xl border border-slate-800">
            <button onclick="game.setDetailSubTab('contracts')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'contracts' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>📜 Kontrak Suplai (${signedCount}/${MINING_CONTRACTS_CATALOG.length})</span>
              ${isSigning ? `<span class="px-1.5 py-0.2 rounded-full text-[9px] bg-amber-500 text-slate-950 font-bold animate-pulse">Tender</span>` : ''}
            </button>
            <button onclick="game.setDetailSubTab('facilities')" class="flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 ${
              this.detailSubTab === 'facilities' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
            }">
              <span>⛏️ Fasilitas Tambang</span>
            </button>
          </div>

          <!-- Konten Sub-Tab Aktif -->
          <div>
            ${miningTabContent}
          </div>
        </div>
      `;
    }
    // DETAIL: RESTORAN & KULINER (TERMASUK RESTORAN MEWAH)
    else if (biz.sectorId === 'restaurant') {
      const sub = sector.subtypes.find(st => st.id === biz.subTypeId) || sector.subtypes[0];
      const upgradeCost = this.getBusinessUpgradeCost(biz);
      const isUpgrading = !!biz.upgradeInProgress;
      const durationSec = this.getUpgradeDurationSeconds(biz);
      const canAfford = this.state.cash >= upgradeCost;
      const nextRev = Math.round(sub.revenue * Math.pow(1.35, biz.level));

      let upgradeActionHtml = '';
      if (isUpgrading) {
        const remSec = Math.max(0, Math.ceil((biz.upgradeEndTime - Date.now()) / 1000));
        const startTime = biz.upgradeStartTime || Date.now();
        const endTime = biz.upgradeEndTime || (Date.now() + 1000);
        const progress = Math.min(100, Math.max(0, ((Date.now() - startTime) / (endTime - startTime)) * 100));

        upgradeActionHtml = `
          <div class="p-3.5 rounded-xl bg-slate-900/90 border border-amber-500/40 space-y-2">
            <div class="flex items-center justify-between text-xs">
              <span class="font-bold text-amber-300 flex items-center gap-1.5">
                <span class="upgrade-pulsing-badge">🏗️</span>
                Renovasi & Ekspansi Level ${biz.upgradeTargetLevel}
              </span>
              <span data-biz-timer="${biz.upgradeEndTime}" class="font-mono font-bold text-amber-400">
                ${this.formatDuration(remSec)}
              </span>
            </div>
            <div class="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div data-biz-progress data-biz-start="${startTime}" data-biz-end="${endTime}" class="h-full bg-amber-400 progress-striped" style="width: ${progress}%"></div>
            </div>
            <div class="text-[11px] text-slate-400 text-center">Chef & desainer interior sedang memperluas area ruang makan VIP...</div>
          </div>
        `;
      } else {
        upgradeActionHtml = `
          <button onclick="game.upgradeBusinessLevel('${biz.instanceId}')" class="btn-press w-full py-2.5 rounded-xl font-black text-xs transition ${
            canAfford
              ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
              : 'bg-slate-800 text-slate-400 border border-slate-700'
          }">
            Tingkatkan ke Level ${biz.level + 1} (${this.formatCompact(upgradeCost)}) • ⏱️ ${this.formatDuration(durationSec)}
          </button>
        `;
      }

      specificSectionHtml = `
        <div class="p-4 rounded-2xl bg-slate-950 border ${sub.isLuxury ? 'border-amber-500/40' : 'border-slate-800'} space-y-3 text-xs">
          <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-800">
            <div class="flex items-center gap-2.5">
              <span class="text-2xl">${sub.icon || '🍽️'}</span>
              <div>
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-black text-white text-sm">${sub.name}</span>
                  ${sub.isLuxury ? '<span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-black">✨ Restoran Mewah</span>' : ''}
                </div>
                <div class="text-[11px] text-slate-400 mt-0.5">${sub.desc}</div>
              </div>
            </div>
          </div>
          <div class="flex justify-between items-center pb-2 border-b border-slate-800">
            <span class="text-slate-400">Tingkat Operasional:</span>
            <span class="font-bold text-white">Level ${biz.level}</span>
          </div>
          <div class="flex justify-between items-center pb-2 border-b border-slate-800">
            <span class="text-slate-400">Proyeksi Omzet Level ${biz.level + 1}:</span>
            <span class="font-bold text-emerald-400">+${this.formatMoney(nextRev)}/jam</span>
          </div>
          ${upgradeActionHtml}
        </div>
      `;
    }
    else {
      const upgradeCost = this.getBusinessUpgradeCost(biz);
      const isUpgrading = !!biz.upgradeInProgress;
      const durationSec = this.getUpgradeDurationSeconds(biz);
      const canAfford = this.state.cash >= upgradeCost;

      let upgradeActionHtml = '';
      if (isUpgrading) {
        const remSec = Math.max(0, Math.ceil((biz.upgradeEndTime - Date.now()) / 1000));
        const startTime = biz.upgradeStartTime || Date.now();
        const endTime = biz.upgradeEndTime || (Date.now() + 1000);
        const progress = Math.min(100, Math.max(0, ((Date.now() - startTime) / (endTime - startTime)) * 100));

        upgradeActionHtml = `
          <div class="p-3.5 rounded-xl bg-slate-900/90 border border-emerald-500/40 space-y-2">
            <div class="flex items-center justify-between text-xs">
              <span class="font-bold text-emerald-300 flex items-center gap-1.5">
                <span class="upgrade-pulsing-badge">🏗️</span>
                Pembangunan Level ${biz.upgradeTargetLevel} Sedang Dikerjakan
              </span>
              <span data-biz-timer="${biz.upgradeEndTime}" class="font-mono font-bold text-emerald-400">
                ${this.formatDuration(remSec)}
              </span>
            </div>
            <div class="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div data-biz-progress data-biz-start="${startTime}" data-biz-end="${endTime}" class="h-full bg-emerald-400 progress-striped" style="width: ${progress}%"></div>
            </div>
            <div class="text-[11px] text-slate-400 text-center">Fasilitas sedang diperluas oleh tim kontraktor...</div>
          </div>
        `;
      } else {
        upgradeActionHtml = `
          <button onclick="game.upgradeBusinessLevel('${biz.instanceId}')" class="btn-press w-full py-2.5 rounded-xl font-black text-xs transition ${
            canAfford
              ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
              : 'bg-slate-800 text-slate-400 border border-slate-700'
          }">
            Tingkatkan ke Level ${biz.level + 1} (${this.formatCompact(upgradeCost)}) • ⏱️ ${this.formatDuration(durationSec)}
          </button>
        `;
      }

      specificSectionHtml = `
        <div class="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3 text-xs">
          <div class="flex justify-between items-center pb-2 border-b border-slate-800">
            <span class="text-slate-400">Nama Perusahaan:</span>
            <span class="font-bold text-white">${biz.name}</span>
          </div>
          <div class="flex justify-between items-center pb-2 border-b border-slate-800">
            <span class="text-slate-400">Sektor Industri:</span>
            <span class="font-bold text-emerald-400">${sector.name}</span>
          </div>
          <div class="flex justify-between items-center pb-2 border-b border-slate-800">
            <span class="text-slate-400">Tingkat Operasional:</span>
            <span class="font-bold text-white">Level ${biz.level}</span>
          </div>
          ${upgradeActionHtml}
        </div>
      `;
    }

    const currentGroup = (this.state.businessGroups || []).find(g => g.id === biz.groupId);

    container.innerHTML = `
      <div class="mb-3 flex items-center justify-between pb-2 border-b border-slate-800">
        <button onclick="game.showOwnedBusinesses()" class="btn-press px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs flex items-center gap-1">
          <span>← Kembali ke Bisnis Saya</span>
        </button>
        ${bizTax.suspended ? `<span class="text-xs font-black text-rose-400">Rp 0/jam (Dibekukan DJP)</span>` : (biz.sectorId === 'airline'
          ? (() => {
              const alStats = this.getAirlineOperatingStats(biz);
              if (hourlyRev > 0) return `<span class="text-xs font-black text-emerald-400">+${this.formatCompact(hourlyRev)}/jam (Tiket)</span>`;
              if (alStats.groundedPlanesCount > 0 || alStats.inMaintenancePlanesCount > 0) return `<span class="text-xs font-black text-rose-400">Rp 0/jam (Maintenance/Grounded)</span>`;
              return `<span class="text-xs font-black text-amber-400">Rp 0/jam (Belum Launch Flight)</span>`;
            })()
          : (hourlyRev >= 0 
            ? `<span class="text-xs font-black text-emerald-400">+${this.formatCompact(hourlyRev)}/jam</span>` 
            : `<span class="text-xs font-black text-rose-400">${this.formatCompact(hourlyRev)}/jam (Beban Gaji)</span>`))}
      </div>

      <div class="glass-panel rounded-2xl border ${bizTax.suspended ? 'tax-suspended-glow border-rose-500/80 bg-rose-950/10' : 'border-slate-800'} overflow-hidden mb-3">
        <div class="relative h-28 w-full bg-slate-800 overflow-hidden">
          <img src="${sector.image}" alt="${biz.name}" class="w-full h-full object-cover" onerror="this.style.display='none'">
          <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent"></div>
          
          <div class="absolute bottom-2 left-3 right-3 flex items-end justify-between gap-2">
            <div class="min-w-0 flex-1 pr-1">
              <div class="text-[11px] text-emerald-400 font-bold uppercase flex items-center gap-1.5 flex-wrap">
                <span>${sector.name}</span>
                ${currentGroup ? `<span class="px-2 py-0.5 rounded bg-blue-500/80 text-slate-950 font-black text-[9px]">🏢 ${currentGroup.name}</span>` : ''}
              </div>
              <div class="flex items-center gap-2 mt-0.5">
                <h3 class="font-black text-white text-base sm:text-lg leading-tight drop-shadow-md truncate">${biz.name}</h3>
                <button onclick="game.openRenameBusinessModal('${biz.instanceId}')" class="btn-press px-2 py-0.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-[10px] font-bold flex items-center gap-1 shrink-0" title="Ubah Nama Bisnis">
                  <span>✏️ Ubah Nama</span>
                </button>
              </div>
            </div>
            ${bizTax.suspended ? `
              <span class="text-[10px] px-2.5 py-1 rounded-full bg-rose-500 text-slate-950 font-black shadow-md shadow-rose-500/20 tax-warning-pulse shrink-0">
                ⚠️ DIBEKUKAN DJP
              </span>
            ` : ''}
          </div>
        </div>
      </div>

      <!-- Status Induk Holding / Grup Bisnis -->
      <div class="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 mb-3 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-lg shrink-0">
            ${currentGroup ? (currentGroup.icon || '🏢') : '🏢'}
          </div>
          <div class="min-w-0">
            <span class="text-[9px] text-slate-400 uppercase font-extrabold tracking-wider block">Induk Konglomerasi</span>
            <div class="text-xs font-black text-white truncate">
              ${currentGroup ? `${currentGroup.name}` : '<span class="text-slate-400 font-normal">Perusahaan Independen (Tanpa Holding)</span>'}
            </div>
          </div>
        </div>
        <button onclick="game.openAssignGroupModal('${biz.instanceId}')" class="btn-press px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs flex items-center gap-1 shrink-0 shadow-sm">
          <span>${currentGroup ? 'Pindah Grup' : '+ Gabung Grup'}</span>
        </button>
      </div>

      <!-- Valuasi & Laba Bersih All-Time -->
      <div class="grid grid-cols-2 gap-2 mb-3">
        <div class="p-3 rounded-2xl bg-slate-900/80 border border-slate-800">
          <span class="text-[10px] text-slate-400 font-semibold flex items-center gap-1">🏛️ Valuasi Aset Bisnis</span>
          <div class="text-sm font-black text-amber-300 font-mono mt-0.5">${this.formatMoney(bizValuation)}</div>
          <span class="text-[9px] text-slate-500">Estimasi total nilai aset & fasilitas</span>
        </div>
        <div class="p-3 rounded-2xl bg-slate-900/80 border border-slate-800">
          <span class="text-[10px] text-slate-400 font-semibold flex items-center gap-1">📊 Laba Bersih All-Time</span>
          <div class="text-sm font-black ${allTimeEarn >= 0 ? 'text-emerald-400' : 'text-rose-400'} font-mono mt-0.5">
            ${allTimeEarn >= 0 ? '+' : ''}${this.formatMoney(allTimeEarn)}
          </div>
          <span class="text-[9px] text-slate-500">Total akumulasi keuntungan bersih</span>
        </div>
      </div>

      <!-- Opsi Jual Bisnis (30% Valuasi Pasar) -->
      <div class="p-3 rounded-2xl bg-slate-900/90 border border-rose-500/30 flex items-center justify-between gap-2.5 mb-3">
        <div class="min-w-0 flex-1">
          <div class="text-xs font-bold text-white flex items-center gap-1.5">
            <span>🏷️ Jual & Likuidasi Bisnis</span>
          </div>
          <div class="text-[10px] text-slate-400 mt-0.5 leading-snug">
            Cairkan dana <strong class="text-amber-300 font-bold">30%</strong> dari kapitalisasi pasar (<strong class="text-emerald-400 font-mono font-bold">${this.formatMoney(Math.round(bizValuation * 0.3))}</strong>).
          </div>
        </div>
        <button onclick="game.sellBusiness('${biz.instanceId}')" class="btn-press px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shrink-0 flex items-center gap-1 shadow-md shadow-rose-600/20">
          <span>Jual Bisnis</span>
        </button>
      </div>

      <!-- Pajak Status Bisnis jika ada tunggakan -->
      ${bizTax.unpaid > 0 ? `
        <div class="p-3 rounded-2xl ${bizTax.suspended ? 'bg-rose-500/10 border border-rose-500 text-rose-300' : 'bg-amber-500/10 border border-amber-500/40 text-amber-300'} mb-3 space-y-2 shadow-md">
          <div class="flex items-center justify-between text-xs font-bold">
            <span class="flex items-center gap-1.5">
              ${bizTax.suspended ? '🚨 Operasional Dibekukan DJP' : '⏳ SPT Pajak Mandiri Perusahaan'}
            </span>
            ${!bizTax.suspended && bizTax.deadline ? `<span class="font-mono font-bold text-amber-400 text-xs" data-tax-timer="${bizTax.deadline}">...</span>` : `<span class="text-[10px] px-2 py-0.5 rounded bg-rose-500 text-slate-950 font-black">SANKSI DJP</span>`}
          </div>
          <p class="text-[11px] text-slate-300">
            Tunggakan Pajak (5%): <strong class="${bizTax.suspended ? 'text-rose-400' : 'text-amber-300'}">${this.formatMoney(bizTax.unpaid)}</strong>
            ${bizTax.suspended ? ' — Operasional perusahaan ini dihentikan oleh DJP sampai tunggakan dilunasi.' : ' — Wajib dibayarkan sebelum batas waktu 72 jam real-time berakhir.'}
          </p>
          <button onclick="game.payBusinessTax('${biz.instanceId}')" class="btn-press w-full py-2 rounded-xl ${bizTax.suspended ? 'bg-rose-500 text-slate-950 hover:bg-rose-400' : 'bg-amber-500 text-slate-950 hover:bg-amber-400'} font-black text-xs shadow-md">
            💳 Lunasi Pajak Bisnis Ini (${this.formatMoney(bizTax.unpaid)})
          </button>
        </div>
      ` : ''}

      ${specificSectionHtml}
    `;
  },

  renderInvestments() {
    this.renderStockList();
    this.renderCryptoList();
    this.renderCommodities();
    this.renderRealEstate();
  },

  renderStockList() {
    const portView = document.getElementById('stocks-view-portfolio');
    const mktView = document.getElementById('stocks-view-market');
    const portCont = document.getElementById('stock-portfolio-container');
    const summaryCard = document.getElementById('stocks-summary-card');
    const mktCont = document.getElementById('stock-list-container');
    const countEl = document.getElementById('stocks-portfolio-count');
    const stockBanner = document.getElementById('stocks-tax-banner');

    // 1. RENDER PORTFOLIO VIEW (Default View)
    if (this.stockView === 'portfolio') {
      if (portView) portView.classList.remove('hidden');
      if (mktView) mktView.classList.add('hidden');

      // Render Tax Banner di Portofolio Saham
      if (stockBanner && this.state.taxes) {
        const taxStock = this.state.taxes.stocks;
        if (taxStock && taxStock.suspended) {
          stockBanner.className = 'mb-3.5 p-3.5 rounded-2xl bg-rose-500/10 border tax-suspended-glow border-rose-500 text-xs shadow-lg space-y-2';
          stockBanner.innerHTML = `
            <div class="flex items-center justify-between text-rose-400 font-black">
              <span class="flex items-center gap-1.5">🚨 DIVIDEN SAHAM DIBEKUKAN OLEH KANTOR PAJAK (DJP)</span>
              <span class="text-[10px] px-2 py-0.5 rounded bg-rose-500 text-slate-950 font-black">SANKSI DJP</span>
            </div>
            <p class="text-[11px] text-slate-300">
              Anda memiliki tunggakan pajak dividen saham sebesar <strong class="text-rose-400">${this.formatMoney(taxStock.unpaid)}</strong> yang telah melewati batas 72 jam dunia nyata. Seluruh pencairan dividen saham dibekukan (Rp 0/jam) sampai pajak dilunasi!
            </p>
            <button onclick="game.payTax('stocks')" class="btn-press w-full py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-black text-xs shadow-md shadow-rose-500/20 flex items-center justify-center gap-1.5">
              <span>💳 Lunasi Pajak Dividen Saham Sekarang (${this.formatMoney(taxStock.unpaid)})</span>
            </button>
          `;
          stockBanner.classList.remove('hidden');
        } else if (taxStock && taxStock.unpaid > 0) {
          const remSec = Math.max(0, Math.ceil((taxStock.deadline - Date.now()) / 1000));
          const mins = Math.floor(remSec / 60);
          const secs = remSec % 60;
          stockBanner.className = 'mb-3.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/40 text-xs shadow-md space-y-2';
          stockBanner.innerHTML = `
            <div class="flex items-center justify-between text-amber-300 font-bold">
              <span class="flex items-center gap-1.5">⏳ Tagihan Pajak Dividen Saham Berjalan</span>
              <span class="font-mono text-amber-400 font-bold" data-tax-timer="${taxStock.deadline}">${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}</span>
            </div>
            <div class="flex items-center justify-between text-[11px]">
              <span class="text-slate-300">Pajak Terhutang (5%): <strong class="text-amber-300">${this.formatMoney(taxStock.unpaid)}</strong></span>
              <button onclick="game.payTax('stocks')" class="btn-press px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-sm">
                Bayar Pajak
              </button>
            </div>
          `;
          stockBanner.classList.remove('hidden');
        } else {
          stockBanner.className = 'hidden mb-3';
          stockBanner.innerHTML = '';
        }
      }

      let totalShares = 0;
      let totalMarketVal = 0;
      let totalCostVal = 0;
      let totalHourlyDiv = 0;
      let ownedCount = 0;

      const isStocksSuspended = this.state.taxes && this.state.taxes.stocks && this.state.taxes.stocks.suspended;

      const ownedStocks = [];
      STOCKS_CATALOG.forEach(stock => {
        const userHold = this.state.stocks[stock.symbol] || { shares: 0, totalCost: 0 };
        if (userHold.shares > 0) {
          const price = this.stockPrices[stock.symbol] || stock.basePrice;
          const marketVal = userHold.shares * price;
          const pnl = marketVal - userHold.totalCost;
          const hourlyDiv = Math.round(marketVal * (stock.dividendYieldHourly || 0));

          totalShares += userHold.shares;
          totalMarketVal += marketVal;
          totalCostVal += userHold.totalCost;
          totalHourlyDiv += hourlyDiv;
          ownedCount += 1;

          ownedStocks.push({ stock, userHold, price, marketVal, pnl, hourlyDiv });
        }
      });

      if (countEl) countEl.innerText = `${ownedCount} Saham Dimiliki`;

      const totalPnL = totalMarketVal - totalCostVal;
      const pnlPercent = totalCostVal > 0 ? (totalPnL / totalCostVal) * 100 : 0;

      if (summaryCard) {
        summaryCard.innerHTML = `
          <div class="flex items-center justify-between border-b border-slate-800 pb-2">
            <div>
              <span class="text-[10px] uppercase font-bold text-slate-400">Total Nilai Saham:</span>
              <div class="text-base font-black text-white">${this.formatMoney(totalMarketVal)}</div>
            </div>
            <div class="text-right">
              <span class="text-[10px] uppercase font-bold text-slate-400">Hasil Dividen:</span>
              <div class="text-xs font-black ${isStocksSuspended ? 'text-rose-400' : 'text-emerald-400'}">
                ${isStocksSuspended ? 'Rp 0/jam (Disuspend DJP)' : `+${this.formatCompact(totalHourlyDiv)}/jam`}
              </div>
            </div>
          </div>
          <div class="flex items-center justify-between text-xs pt-0.5">
            <span class="text-slate-400">Total Untung / Rugi (P&L):</span>
            <span class="font-extrabold ${totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}">
              ${totalPnL >= 0 ? '+' : ''}${this.formatMoney(totalPnL)} (${pnlPercent >= 0 ? '+' : ''}${pnlPercent.toFixed(2)}%)
            </span>
          </div>
        `;
      }

      if (portCont) {
        if (ownedStocks.length === 0) {
          portCont.innerHTML = `
            <div class="glass-panel p-6 rounded-2xl border border-slate-800 text-center space-y-3">
              <div class="text-4xl">📈</div>
              <h4 class="font-bold text-white text-sm">Belum Ada Saham di Portofolio</h4>
              <p class="text-xs text-slate-400">Beli saham dari 16 emiten perusahaan terbuka untuk mendapatkan dividen per jam dan potensi keuntungan modal (capital gain).</p>
              <button onclick="game.setStockView('market')" class="btn-press px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/20">
                + Beli Saham Baru di Bursa
              </button>
            </div>
          `;
        } else {
          portCont.innerHTML = ownedStocks.map(({ stock, userHold, price, marketVal, pnl, hourlyDiv }) => {
            const pnlP = userHold.totalCost > 0 ? (pnl / userHold.totalCost) * 100 : 0;
            const history = this.stockHistories[stock.symbol];
            const prevPrice = history && history.length >= 2 ? history[history.length - 2] : price;
            const changePercent = ((price - prevPrice) / prevPrice) * 100;
            const isUp = changePercent >= 0;
            const sparklineSvg = this.generateSparkline(history, isUp ? '#00e676' : '#ff3366');

            return `
              <div class="glass-panel p-3.5 rounded-2xl border ${isStocksSuspended ? 'tax-suspended-glow border-rose-500/80 bg-rose-950/10' : 'border-slate-800/80'} mb-3 card-transition shadow-sm">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2.5">
                    <div class="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-lg">
                      ${stock.icon}
                    </div>
                    <div>
                      <div class="flex items-center gap-1.5">
                        <span class="font-bold text-white text-sm">${stock.symbol}</span>
                        <span class="text-[11px] text-slate-400 font-medium">(${stock.category})</span>
                      </div>
                      <div class="text-xs text-slate-400 font-medium">${stock.name}</div>
                    </div>
                  </div>

                  <div class="text-right">
                    <div class="font-bold text-white text-sm">${this.formatMoney(price)}</div>
                    <div class="text-xs font-semibold ${isUp ? 'text-emerald-400' : 'text-rose-400'}">
                      ${isUp ? '▲' : '▼'} ${Math.abs(changePercent).toFixed(2)}%
                    </div>
                  </div>
                </div>

                <div class="my-2 h-6 w-full overflow-hidden flex items-center justify-center">
                  ${sparklineSvg}
                </div>

                <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1.5 text-xs mb-2.5">
                  <div class="flex justify-between">
                    <span class="text-slate-400">Lembar Dimiliki:</span>
                    <span class="font-bold text-white">${userHold.shares.toLocaleString()} Lembar (${this.formatMoney(marketVal)})</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-slate-400">Keuntungan / Kerugian:</span>
                    <span class="font-bold ${pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}">
                      ${pnl >= 0 ? '+' : ''}${this.formatMoney(pnl)} (${pnlP >= 0 ? '+' : ''}${pnlP.toFixed(2)}%)
                    </span>
                  </div>
                  <div class="flex justify-between border-t border-slate-800/60 pt-1">
                    <span class="text-slate-400">Dividen Rutin:</span>
                    <span class="font-bold ${isStocksSuspended ? 'text-rose-400' : 'text-emerald-400'}">
                      ${isStocksSuspended ? 'Rp 0/jam (Dibekukan DJP)' : `+${this.formatMoney(hourlyDiv)}/jam (+${(stock.dividendYieldHourly * 100).toFixed(2)}%)`}
                    </span>
                  </div>
                </div>

                <div class="flex gap-2">
                  <button onclick="game.sellStock('${stock.symbol}', Math.max(1, Math.floor(${userHold.shares} * 0.25)))" class="btn-press flex-1 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-bold">
                    Jual 25%
                  </button>
                  <button onclick="event.stopPropagation(); game.openStockDetail('${stock.symbol}')" class="btn-press flex-1 py-1.5 rounded-xl bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/40 text-xs font-bold flex items-center justify-center gap-1 shadow-sm">
                    <span>Detail & Trading 📊</span>
                  </button>
                </div>
              </div>
            `;
          }).join('');
        }
      }
    }

    // 2. RENDER MARKET VIEW
    else {
      if (portView) portView.classList.add('hidden');
      if (mktView) mktView.classList.remove('hidden');

      if (mktCont) {
        let html = '';
        STOCKS_CATALOG.forEach(stock => {
          const price = this.stockPrices[stock.symbol];
          const history = this.stockHistories[stock.symbol];
          const prevPrice = history && history.length >= 2 ? history[history.length - 2] : price;
          const changePercent = ((price - prevPrice) / prevPrice) * 100;
          const isUp = changePercent >= 0;

          const userHold = this.state.stocks[stock.symbol] || { shares: 0, totalCost: 0 };
          const holdValue = userHold.shares * price;
          const profitLoss = holdValue - userHold.totalCost;
          const sparklineSvg = this.generateSparkline(history, isUp ? '#00e676' : '#ff3366');

          html += `
            <div class="glass-panel p-3.5 rounded-2xl border border-slate-800/80 mb-3 card-transition cursor-pointer hover:border-blue-500/50" onclick="game.openStockDetail('${stock.symbol}')">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2.5">
                  <div class="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-lg">
                    ${stock.icon}
                  </div>
                  <div>
                    <div class="flex items-center gap-1.5">
                      <span class="font-bold text-white text-sm">${stock.symbol}</span>
                      <span class="text-[11px] text-slate-400 font-medium">(${stock.category})</span>
                    </div>
                    <div class="text-xs text-slate-400 font-medium">${stock.name}</div>
                  </div>
                </div>

                <div class="text-right">
                  <div class="font-bold text-white text-sm">${this.formatMoney(price)}</div>
                  <div class="text-xs font-semibold ${isUp ? 'text-emerald-400' : 'text-rose-400'} flex items-center justify-end gap-0.5">
                    <span>${isUp ? '▲' : '▼'} ${Math.abs(changePercent).toFixed(2)}%</span>
                  </div>
                </div>
              </div>

              <div class="my-2 h-7 w-full overflow-hidden flex items-center justify-center">
                ${sparklineSvg}
              </div>

              <div class="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                <div>
                  <span class="text-slate-400">Dimiliki: </span>
                  <span class="font-bold text-white">${userHold.shares.toLocaleString()} lembar</span>
                  ${userHold.shares > 0 ? `
                    <span class="text-[11px] ml-1.5 ${profitLoss >= 0 ? 'text-emerald-400' : 'text-rose-400'}">
                      (${profitLoss >= 0 ? '+' : ''}${this.formatCompact(profitLoss)})
                    </span>
                  ` : ''}
                  <div class="text-[11px] text-emerald-400/80 mt-0.5">Dividen: +${(stock.dividendYieldHourly * 100).toFixed(2)}%/jam</div>
                </div>

                <button onclick="event.stopPropagation(); game.openStockDetail('${stock.symbol}')" class="btn-press px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-sm">
                  Detail & Trade 📊
                </button>
              </div>
            </div>
          `;
        });
        mktCont.innerHTML = html;
      }
    }
  },

  renderCryptoList() {
    const portView = document.getElementById('crypto-view-portfolio');
    const mktView = document.getElementById('crypto-view-market');
    const portCont = document.getElementById('crypto-portfolio-container');
    const summaryCard = document.getElementById('crypto-summary-card');
    const mktCont = document.getElementById('crypto-list-container');
    const countEl = document.getElementById('crypto-portfolio-count');

    // 1. RENDER PORTFOLIO VIEW (Default View)
    if (this.cryptoView === 'portfolio') {
      if (portView) portView.classList.remove('hidden');
      if (mktView) mktView.classList.add('hidden');

      let totalMarketVal = 0;
      let totalCostVal = 0;
      let ownedCount = 0;

      const ownedCrypto = [];
      CRYPTO_CATALOG.forEach(coin => {
        const userHold = this.state.crypto[coin.symbol] || { amount: 0, totalCost: 0 };
        if (userHold.amount > 0.0000001) {
          const price = this.cryptoPrices[coin.symbol] || coin.basePrice;
          const marketVal = userHold.amount * price;
          const pnl = marketVal - userHold.totalCost;

          totalMarketVal += marketVal;
          totalCostVal += userHold.totalCost;
          ownedCount += 1;

          ownedCrypto.push({ coin, userHold, price, marketVal, pnl });
        } else if (userHold.amount > 0) {
          userHold.amount = 0;
          userHold.totalCost = 0;
        }
      });

      if (countEl) countEl.innerText = `${ownedCount} Aset Kripto Dimiliki`;

      const totalPnL = totalMarketVal - totalCostVal;
      const pnlPercent = totalCostVal > 0 ? (totalPnL / totalCostVal) * 100 : 0;

      if (summaryCard) {
        summaryCard.innerHTML = `
          <div class="flex items-center justify-between border-b border-slate-800 pb-2">
            <div>
              <span class="text-[10px] uppercase font-bold text-slate-400">Total Nilai Dompet Kripto:</span>
              <div class="text-base font-black text-amber-400">${this.formatMoney(totalMarketVal)}</div>
            </div>
            <div class="text-right">
              <span class="text-[10px] uppercase font-bold text-slate-400">Total Modal:</span>
              <div class="text-xs font-bold text-white">${this.formatCompact(totalCostVal)}</div>
            </div>
          </div>
          <div class="flex items-center justify-between text-xs pt-0.5">
            <span class="text-slate-400">Total Untung / Rugi (P&L):</span>
            <span class="font-extrabold ${totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}">
              ${totalPnL >= 0 ? '+' : ''}${this.formatMoney(totalPnL)} (${pnlPercent >= 0 ? '+' : ''}${pnlPercent.toFixed(2)}%)
            </span>
          </div>
        `;
      }

      if (portCont) {
        if (ownedCrypto.length === 0) {
          portCont.innerHTML = `
            <div class="glass-panel p-6 rounded-2xl border border-slate-800 text-center space-y-3">
              <div class="text-4xl">🪙</div>
              <h4 class="font-bold text-white text-sm">Dompet Kripto Masih Kosong</h4>
              <p class="text-xs text-slate-400">Investasi pada mata uang kripto global untuk meraih keuntungan dari pergerakan harga yang dinamis.</p>
              <button onclick="game.setCryptoView('market')" class="btn-press px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs shadow-md shadow-amber-400/20">
                + Beli Kripto Baru di Pasar
              </button>
            </div>
          `;
        } else {
          portCont.innerHTML = ownedCrypto.map(({ coin, userHold, price, marketVal, pnl }) => {
            const pnlP = userHold.totalCost > 0 ? (pnl / userHold.totalCost) * 100 : 0;
            const history = this.cryptoHistories[coin.symbol];
            const prevPrice = history && history.length >= 2 ? history[history.length - 2] : price;
            const changePercent = ((price - prevPrice) / prevPrice) * 100;
            const isUp = changePercent >= 0;
            const sparklineSvg = this.generateSparkline(history, isUp ? '#00e676' : '#ff3366');

            return `
              <div class="glass-panel p-3.5 rounded-2xl border border-slate-800/80 mb-3 card-transition shadow-sm">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2.5">
                    <div class="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center shrink-0 shadow-md bg-slate-900 border border-amber-500/30">
                      <img src="${coin.logo || 'images/crypto_bitcoin.svg'}" alt="${coin.name}" class="w-full h-full object-contain">
                    </div>
                    <div>
                      <div class="flex items-center gap-1.5">
                        <span class="font-bold text-white text-sm">${coin.name}</span>
                        <span class="text-xs text-slate-400 font-semibold">(${coin.symbol})</span>
                      </div>
                      <div class="text-xs text-slate-400 font-medium">Volatilitas Tinggi</div>
                    </div>
                  </div>

                  <div class="text-right">
                    <div class="font-bold text-white text-sm">${this.formatMoney(price)}</div>
                    <div class="text-xs font-semibold ${isUp ? 'text-emerald-400' : 'text-rose-400'}">
                      ${isUp ? '▲' : '▼'} ${Math.abs(changePercent).toFixed(2)}%
                    </div>
                  </div>
                </div>

                <div class="my-2 h-6 w-full overflow-hidden flex items-center justify-center">
                  ${sparklineSvg}
                </div>

                <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1.5 text-xs mb-2.5">
                  <div class="flex justify-between">
                    <span class="text-slate-400">Saldo Koin:</span>
                    <span class="font-bold text-white">${userHold.amount.toFixed(4)} ${coin.symbol}</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-slate-400">Nilai Pasar Saat Ini:</span>
                    <span class="font-bold text-amber-400">${this.formatMoney(marketVal)}</span>
                  </div>
                  <div class="flex justify-between border-t border-slate-800/60 pt-1">
                    <span class="text-slate-400">Untung / Rugi (P&L):</span>
                    <span class="font-bold ${pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}">
                      ${pnl >= 0 ? '+' : ''}${this.formatMoney(pnl)} (${pnlP >= 0 ? '+' : ''}${pnlP.toFixed(2)}%)
                    </span>
                  </div>
                </div>

                <div class="flex gap-2">
                  <button onclick="game.sellCrypto('${coin.symbol}', 0.5)" class="btn-press flex-1 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-bold">
                    Jual 50%
                  </button>
                  <button onclick="game.sellCrypto('${coin.symbol}', 1.0)" class="btn-press flex-1 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-bold">
                    Jual 100%
                  </button>
                  <button onclick="event.stopPropagation(); game.openCryptoDetail('${coin.symbol}')" class="btn-press flex-1 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/40 text-xs font-bold flex items-center justify-center gap-1 shadow-sm">
                    <span>Detail & Trading ⚡</span>
                  </button>
                </div>
              </div>
            `;
          }).join('');
        }
      }
    }

    // 2. RENDER MARKET VIEW
    else {
      if (portView) portView.classList.add('hidden');
      if (mktView) mktView.classList.remove('hidden');

      if (mktCont) {
        let html = '';
        CRYPTO_CATALOG.forEach(coin => {
          const price = this.cryptoPrices[coin.symbol];
          const history = this.cryptoHistories[coin.symbol];
          const prevPrice = history && history.length >= 2 ? history[history.length - 2] : price;
          const changePercent = ((price - prevPrice) / prevPrice) * 100;
          const isUp = changePercent >= 0;

          const userHold = this.state.crypto[coin.symbol] || { amount: 0, totalCost: 0 };
          const holdValue = userHold.amount * price;
          const profitLoss = holdValue - userHold.totalCost;
          const sparklineSvg = this.generateSparkline(history, isUp ? '#00e676' : '#ff3366');

          html += `
            <div class="glass-panel p-3.5 rounded-2xl border border-slate-800/80 mb-3 card-transition cursor-pointer hover:border-amber-500/50" onclick="game.openCryptoDetail('${coin.symbol}')">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2.5">
                  <div class="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center shrink-0 shadow-md bg-slate-900 border border-slate-700/80">
                    <img src="${coin.logo || 'images/crypto_bitcoin.svg'}" alt="${coin.name}" class="w-full h-full object-contain">
                  </div>
                  <div>
                    <div class="flex items-center gap-1.5">
                      <span class="font-bold text-white text-sm">${coin.name}</span>
                      <span class="text-xs text-slate-400 font-semibold">(${coin.symbol})</span>
                    </div>
                    <div class="text-xs text-slate-400 font-medium">Volatilitas Tinggi</div>
                  </div>
                </div>

                <div class="text-right">
                  <div class="font-bold text-white text-sm">${this.formatMoney(price)}</div>
                  <div class="text-xs font-semibold ${isUp ? 'text-emerald-400' : 'text-rose-400'}">
                    ${isUp ? '▲' : '▼'} ${Math.abs(changePercent).toFixed(2)}%
                  </div>
                </div>
              </div>

              <div class="my-2 h-7 w-full overflow-hidden flex items-center justify-center">
                ${sparklineSvg}
              </div>

              <div class="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                <div>
                  <span class="text-slate-400">Saldo: </span>
                  <span class="font-bold text-white">${(userHold.amount > 0.0000001 ? (userHold.amount < 0.01 ? userHold.amount.toFixed(6) : userHold.amount.toFixed(4)) : '0.0000')} ${coin.symbol}</span>
                  ${userHold.amount > 0.0000001 ? `
                    <div class="text-[11px] ${profitLoss >= 0 ? 'text-emerald-400' : 'text-rose-400'}">
                      ${profitLoss >= 0 ? '+' : ''}${this.formatCompact(profitLoss)}
                    </div>
                  ` : ''}
                </div>

                <button onclick="event.stopPropagation(); game.openCryptoDetail('${coin.symbol}')" class="btn-press px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-sm">
                  Detail & Trade ⚡
                </button>
              </div>
            </div>
          `;
        });
        mktCont.innerHTML = html;
      }
    }
  },

  renderCommodities() {
    const sec = document.getElementById('invest-commodity-sec');
    if (!sec) return;

    const commList = typeof COMMODITIES_CATALOG !== 'undefined' ? COMMODITIES_CATALOG : [];
    const positions = Array.isArray(this.state.commodityPositions) ? this.state.commodityPositions : [];

    // Calculate Position Stats
    let totalMargin = 0;
    let totalPnl = 0;
    positions.forEach(pos => {
      totalMargin += pos.margin;
      const curPrice = (this.commodityPrices && this.commodityPrices[pos.symbol]) || pos.entryPrice;
      const priceChange = (curPrice - pos.entryPrice) / pos.entryPrice;
      const pnlRate = (pos.type === 'LONG' ? priceChange : -priceChange) * (pos.leverage || 1);
      totalPnl += Math.round(pos.margin * pnlRate);
    });

    const realizedProfit = (this.state.stats && this.state.stats.commodityTradingProfit) || 0;
    const pnlSign = totalPnl >= 0 ? '+' : '';
    const pnlColor = totalPnl >= 0 ? 'text-emerald-400' : 'text-rose-400';

    let html = `
      <!-- SUMMARY CARD TRADING KOMODITAS -->
      <div class="glass-panel p-4 rounded-2xl border border-slate-800 shadow-lg">
        <div class="flex items-center justify-between mb-3 border-b border-slate-800 pb-2">
          <div>
            <h3 class="font-black text-white text-sm flex items-center gap-1.5">
              <span>🛢️</span> Bursa Trading Komoditas Berjangka
            </h3>
            <p class="text-[11px] text-slate-400">Trading posisi LONG (Prediksi Naik) atau SHORT (Prediksi Turun) dengan leverage hingga 20x</p>
          </div>
          <span class="px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-[10px] font-bold text-amber-400">
            ${positions.length} Kontrak Aktif
          </span>
        </div>

        <div class="grid grid-cols-3 gap-2 text-xs">
          <div class="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
            <span class="text-[10px] text-slate-400 block uppercase font-bold">Jaminan Terpasang</span>
            <span class="font-black text-white text-sm">${this.formatMoney(totalMargin)}</span>
          </div>
          <div class="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
            <span class="text-[10px] text-slate-400 block uppercase font-bold">Floating PnL</span>
            <span class="font-black ${pnlColor} text-sm">${pnlSign}${this.formatMoney(totalPnl)}</span>
          </div>
          <div class="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
            <span class="text-[10px] text-slate-400 block uppercase font-bold">Total Laba Terealisasi</span>
            <span class="font-black ${realizedProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'} text-sm">
              ${realizedProfit >= 0 ? '+' : ''}${this.formatMoney(realizedProfit)}
            </span>
          </div>
        </div>
      </div>

      <!-- DAFTAR POSISI TERBUKA (OPEN POSITIONS) -->
      <div>
        <div class="flex justify-between items-center mb-2">
          <h4 class="font-extrabold text-white text-xs uppercase tracking-wider flex items-center gap-1.5">
            <span>📋</span> Posisi Kontrak Terbuka (${positions.length})
          </h4>
        </div>
    `;

    if (positions.length === 0) {
      html += `
        <div class="glass-panel p-6 rounded-2xl border border-slate-800 text-center space-y-2">
          <div class="text-3xl">📭</div>
          <div class="font-bold text-slate-300 text-xs">Belum Ada Posisi Kontrak Terbuka</div>
          <div class="text-[11px] text-slate-500 max-w-xs mx-auto">
            Buka posisi LONG atau SHORT pada komoditas di bawah untuk mulai berspekulasi dan meraih keuntungan!
          </div>
        </div>
      `;
    } else {
      html += `<div class="space-y-2.5">`;
      positions.forEach(pos => {
        const comm = commList.find(c => c.symbol === pos.symbol) || { name: pos.symbol, icon: '📦', unit: 'unit' };
        const curPrice = (this.commodityPrices && this.commodityPrices[pos.symbol]) || pos.entryPrice;
        const priceDiff = curPrice - pos.entryPrice;
        const priceDiffPct = (priceDiff / pos.entryPrice);
        const pnlRate = (pos.type === 'LONG' ? priceDiffPct : -priceDiffPct) * (pos.leverage || 1);
        const posPnl = Math.round(pos.margin * pnlRate);
        const posPnlSign = posPnl >= 0 ? '+' : '';
        const posPnlColor = posPnl >= 0 ? 'text-emerald-400' : 'text-rose-400';
        const isLong = pos.type === 'LONG';
        const posTotalVal = pos.margin * (pos.leverage || 1);

        html += `
          <div class="glass-panel p-3.5 rounded-2xl border ${isLong ? 'border-emerald-500/30' : 'border-rose-500/30'} bg-slate-950/60 shadow-md">
            <div class="flex items-center justify-between pb-2 border-b border-slate-800">
              <div class="flex items-center gap-2">
                <span class="text-lg">${comm.icon}</span>
                <div>
                  <div class="font-extrabold text-white text-xs flex items-center gap-1.5">
                    <span>${comm.name}</span>
                    <span class="px-1.5 py-0.5 rounded text-[10px] font-black ${isLong ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'}">
                      ${isLong ? '🟢 LONG' : '🔴 SHORT'}
                    </span>
                    <span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      ${pos.leverage || 1}x
                    </span>
                  </div>
                  <div class="text-[10px] text-slate-400">Modal Jaminan: ${this.formatMoney(pos.margin)} (Nilai: ${this.formatCompact(posTotalVal)})</div>
                </div>
              </div>
              <button onclick="game.closeCommodityPosition('${pos.id}')" class="btn-press px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-xs font-bold shadow-sm">
                Tutup Posisi
              </button>
            </div>

            <div class="grid grid-cols-3 gap-2 pt-2 text-[11px]">
              <div>
                <span class="text-slate-500 block text-[10px]">Harga Masuk:</span>
                <span class="font-mono font-bold text-slate-300">${this.formatMoney(pos.entryPrice)}</span>
              </div>
              <div>
                <span class="text-slate-500 block text-[10px]">Harga Saat Ini:</span>
                <span class="font-mono font-bold text-white">${this.formatMoney(curPrice)}</span>
              </div>
              <div class="text-right">
                <span class="text-slate-500 block text-[10px]">Floating PnL:</span>
                <span class="font-mono font-black ${posPnlColor}">
                  ${posPnlSign}${this.formatMoney(posPnl)} (${posPnlSign}${(pnlRate * 100).toFixed(1)}%)
                </span>
              </div>
            </div>
          </div>
        `;
      });
      html += `</div>`;
    }

    html += `
      </div>

      <!-- KATALOG PASAR KOMODITAS -->
      <div class="pt-2">
        <div class="flex justify-between items-center mb-2">
          <h4 class="font-extrabold text-white text-xs uppercase tracking-wider flex items-center gap-1.5">
            <span>🌐</span> Pasar Komoditas Berjangka Global
          </h4>
          <span class="text-[10px] text-slate-400">Harga update live</span>
        </div>

        <div class="space-y-2.5">
    `;

    commList.forEach(comm => {
      const curPrice = (this.commodityPrices && this.commodityPrices[comm.symbol]) || comm.basePrice;
      const history = (this.commodityHistories && this.commodityHistories[comm.symbol]) || [comm.basePrice];
      const prevPrice = history.length > 1 ? history[0] : comm.basePrice;
      const changePct = ((curPrice - prevPrice) / prevPrice) * 100;
      const isUp = changePct >= 0;
      const changeColor = isUp ? 'text-emerald-400' : 'text-rose-400';
      const sparklineSvg = this.generateSparkline(history, isUp ? '#34d399' : '#f87171');

      html += `
        <div class="glass-panel p-3.5 rounded-2xl border border-slate-800 shadow-md card-transition">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <span class="text-2xl">${comm.icon}</span>
              <div>
                <div class="font-bold text-white text-xs flex items-center gap-1.5">
                  <span>${comm.name}</span>
                  <span class="font-mono text-[10px] text-slate-400">(${comm.symbol})</span>
                </div>
                <div class="text-[10px] text-slate-400">${comm.desc}</div>
              </div>
            </div>
            <div class="w-16 h-8 flex-shrink-0">
              ${sparklineSvg}
            </div>
          </div>

          <div class="flex items-center justify-between pt-2.5 mt-2.5 border-t border-slate-800/80">
            <div>
              <div class="font-black text-white text-sm">${this.formatMoney(curPrice)} <span class="text-[10px] font-normal text-slate-400">/ ${comm.unit}</span></div>
              <div class="text-[10px] font-bold ${changeColor}">
                ${isUp ? '▲ +' : '▼ '}${changePct.toFixed(2)}%
              </div>
            </div>

            <div class="flex items-center gap-1.5">
              <button onclick="game.openCommodityModal('${comm.symbol}', 'LONG')" class="btn-press px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-black flex items-center gap-1 shadow-sm">
                <span>🟢</span> LONG
              </button>
              <button onclick="game.openCommodityModal('${comm.symbol}', 'SHORT')" class="btn-press px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-black flex items-center gap-1 shadow-sm">
                <span>🔴</span> SHORT
              </button>
            </div>
          </div>
        </div>
      `;
    });

    html += `
        </div>
      </div>
    `;

    sec.innerHTML = html;
  },

  renderRealEstate() {
    const portView = document.getElementById('property-view-portfolio');
    const catView = document.getElementById('property-view-catalog');
    const portCont = document.getElementById('property-portfolio-container');
    const summaryCard = document.getElementById('property-summary-card');
    const catCont = document.getElementById('realestate-list-container');
    const countEl = document.getElementById('property-portfolio-count');
    const propBanner = document.getElementById('property-tax-banner');

    // 1. RENDER PORTFOLIO VIEW (Default View)
    if (this.propertyView === 'portfolio') {
      if (portView) portView.classList.remove('hidden');
      if (catView) catView.classList.add('hidden');

      // Render Tax Banner di Portofolio Properti
      if (propBanner && this.state.taxes) {
        const taxProp = this.state.taxes.property;
        if (taxProp && taxProp.suspended) {
          propBanner.className = 'mb-3.5 p-3.5 rounded-2xl bg-rose-500/10 border tax-suspended-glow border-rose-500 text-xs shadow-lg space-y-2';
          propBanner.innerHTML = `
            <div class="flex items-center justify-between text-rose-400 font-black">
              <span class="flex items-center gap-1.5">🚨 SEWA PROPERTI DIBEKUKAN OLEH KANTOR PAJAK (DJP)</span>
              <span class="text-[10px] px-2 py-0.5 rounded bg-rose-500 text-slate-950 font-black">SANKSI DJP</span>
            </div>
            <p class="text-[11px] text-slate-300">
              Anda memiliki tunggakan pajak sewa properti sebesar <strong class="text-rose-400">${this.formatMoney(taxProp.unpaid)}</strong> yang telah melewati batas 72 jam dunia nyata. Seluruh pendapatan sewa dibekukan (Rp 0/jam) sampai pajak dilunasi!
            </p>
            <button onclick="game.payTax('property')" class="btn-press w-full py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-black text-xs shadow-md shadow-rose-500/20 flex items-center justify-center gap-1.5">
              <span>💳 Lunasi Pajak Sewa Properti Sekarang (${this.formatMoney(taxProp.unpaid)})</span>
            </button>
          `;
          propBanner.classList.remove('hidden');
        } else if (taxProp && taxProp.unpaid > 0) {
          const remSec = Math.max(0, Math.ceil((taxProp.deadline - Date.now()) / 1000));
          const mins = Math.floor(remSec / 60);
          const secs = remSec % 60;
          propBanner.className = 'mb-3.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/40 text-xs shadow-md space-y-2';
          propBanner.innerHTML = `
            <div class="flex items-center justify-between text-amber-300 font-bold">
              <span class="flex items-center gap-1.5">⏳ Tagihan Pajak Sewa Properti Berjalan</span>
              <span class="font-mono text-amber-400 font-bold" data-tax-timer="${taxProp.deadline}">${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}</span>
            </div>
            <div class="flex items-center justify-between text-[11px]">
              <span class="text-slate-300">Pajak Terhutang (5%): <strong class="text-amber-300">${this.formatMoney(taxProp.unpaid)}</strong></span>
              <button onclick="game.payTax('property')" class="btn-press px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-sm">
                Bayar Pajak
              </button>
            </div>
          `;
          propBanner.classList.remove('hidden');
        } else {
          propBanner.className = 'hidden mb-3';
          propBanner.innerHTML = '';
        }
      }

      let totalUnits = 0;
      let totalGrossRent = 0;
      let totalMaintenance = 0;
      let totalValuation = 0;

      const isPropSuspended = this.state.taxes && this.state.taxes.property && this.state.taxes.property.suspended;

      const ownedProps = [];
      REAL_ESTATE_CATALOG.forEach(prop => {
        const pData = this.getPropertyData(prop.id);
        if (pData.count > 0) {
          let multiplier = 1.0;
          if (pData.furnished) multiplier += 0.25;
          if (pData.internet) multiplier += 0.15;
          const condMultiplier = Math.max(0.4, (pData.condition !== undefined ? pData.condition : 100) / 100);

          const gross = Math.round(prop.hourlyRent * multiplier * condMultiplier * pData.count);
          const maint = Math.round((prop.hourlyMaintenance || (prop.hourlyRent * 0.12)) * pData.count);
          const net = gross - maint;

          let unitVal = prop.price;
          if (pData.furnished) unitVal += prop.furnitureCost;
          if (pData.internet) unitVal += prop.internetCost;
          const val = unitVal * pData.count;

          totalUnits += pData.count;
          totalGrossRent += gross;
          totalMaintenance += maint;
          totalValuation += val;

          ownedProps.push({ prop, pData, gross, maint, net, val });
        }
      });

      if (countEl) countEl.innerText = `${totalUnits} Unit Dimiliki`;

      const totalNetRent = totalGrossRent - totalMaintenance;

      if (summaryCard) {
        summaryCard.innerHTML = `
          <div class="flex items-center justify-between border-b border-slate-800 pb-2">
            <div>
              <span class="text-[10px] uppercase font-bold text-slate-400">Total Valuasi Properti:</span>
              <div class="text-base font-black text-blue-400">${this.formatMoney(totalValuation)}</div>
            </div>
            <div class="text-right">
              <span class="text-[10px] uppercase font-bold text-slate-400">Arus Bersih (Net Rent):</span>
              <div class="text-xs font-black ${isPropSuspended ? 'text-rose-400' : (totalNetRent >= 0 ? 'text-emerald-400' : 'text-rose-400')}">
                ${isPropSuspended ? 'Rp 0/jam (Disuspend DJP)' : `${totalNetRent >= 0 ? '+' : ''}${this.formatMoney(totalNetRent)}/jam`}
              </div>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2 text-xs pt-0.5">
            <div>
              <span class="text-slate-400 block text-[11px]">Sewa Kotor Diterima:</span>
              <span class="font-bold ${isPropSuspended ? 'text-slate-500' : 'text-emerald-400'}">${isPropSuspended ? 'Rp 0' : '+' + this.formatCompact(totalGrossRent)}/jam</span>
            </div>
            <div class="text-right">
              <span class="text-slate-400 block text-[11px]">Biaya Perawatan Rutin:</span>
              <span class="font-bold text-rose-400">-${this.formatCompact(totalMaintenance)}/jam</span>
            </div>
          </div>
        `;
      }

      if (portCont) {
        if (ownedProps.length === 0) {
          portCont.innerHTML = `
            <div class="glass-panel p-6 rounded-2xl border border-slate-800 text-center space-y-3">
              <div class="text-4xl">🏠</div>
              <h4 class="font-bold text-white text-sm">Belum Ada Properti di Portofolio</h4>
              <p class="text-xs text-slate-400">Miliki real estate dan apartemen mewah untuk disewakan, pasang tempat tidur dan internet untuk meningkatkan pendapatan sewa berkali lipat!</p>
              <button onclick="game.setPropertyView('catalog')" class="btn-press px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/20">
                + Beli Properti Baru di Katalog
              </button>
            </div>
          `;
        } else {
          portCont.innerHTML = ownedProps.map(({ prop, pData, gross, maint, net, val }) => {
            const cond = pData.condition !== undefined ? pData.condition : 100;
            const condPercent = Math.round(cond);
            const condLabel = cond.toFixed(1);
            const furnCost = prop.furnitureCost * pData.count;
            const netCost = prop.internetCost * pData.count;
            const serviceCost = Math.round(prop.price * 0.03 * pData.count * ((100 - cond) / 100)) + 500000;

            return `
              <div class="glass-panel rounded-2xl border ${isPropSuspended ? 'tax-suspended-glow border-rose-500/80 bg-rose-950/10' : 'border-blue-500/30'} overflow-hidden mb-3.5 card-transition shadow-lg">
                <div class="relative h-32 w-full bg-slate-800 overflow-hidden">
                  <img src="${prop.image}" alt="${prop.name}" class="w-full h-full object-cover hover:scale-105 transition duration-500" onerror="this.style.display='none'">
                  <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent"></div>
                  
                  <div class="absolute top-2 left-2 flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-950/80 backdrop-blur-md border border-slate-700/60 text-[11px] font-semibold text-slate-300">
                    <span>${prop.icon}</span>
                    <span>📍 ${prop.location}</span>
                  </div>

                  <div class="absolute top-2 right-2">
                    ${isPropSuspended ? `
                      <span class="text-xs px-2.5 py-1 rounded-full bg-rose-500 text-slate-950 font-black shadow-md shadow-rose-500/20 text-[11px] tax-warning-pulse">
                        ⚠️ Dibekukan DJP
                      </span>
                    ` : `
                      <span class="text-xs px-2.5 py-1 rounded-full bg-emerald-500 text-slate-950 font-black shadow-md shadow-emerald-500/20 text-[11px]">
                        ✓ Milik Anda (1 Unit)
                      </span>
                    `}
                  </div>

                  <div class="absolute bottom-2 left-3 right-3 flex items-end justify-between">
                    <div>
                      <h4 class="font-extrabold text-white text-base leading-tight drop-shadow-md">${prop.name}</h4>
                      <div class="text-[11px] text-slate-300 font-medium">Valuasi: ${this.formatCompact(val)}</div>
                    </div>
                    <span class="text-xs font-black ${isPropSuspended ? 'text-rose-400 border-rose-500/50' : (net >= 0 ? 'text-emerald-400 border-slate-800' : 'text-rose-400 border-slate-800')} bg-slate-950/90 px-2 py-0.5 rounded-lg border">
                      ${isPropSuspended ? 'Rp 0/jam (Disuspend)' : `${net >= 0 ? '+' : ''}${this.formatCompact(net)}/jam`}
                    </span>
                  </div>
                </div>

                <div class="p-3.5 space-y-3">
                  <!-- Breakdown Sewa & Biaya Perawatan -->
                  <div class="grid grid-cols-2 gap-2 text-xs p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div>
                      <span class="text-slate-400 text-[11px] block">Sewa Kotor:</span>
                      <span class="font-bold text-emerald-400">+${this.formatCompact(gross)}/jam</span>
                    </div>
                    <div class="text-right">
                      <span class="text-slate-400 text-[11px] block">Biaya Perawatan:</span>
                      <span class="font-bold text-rose-400">-${this.formatCompact(maint)}/jam</span>
                    </div>
                  </div>

                  <!-- Kondisi Properti & Servis -->
                  <div class="space-y-1.5">
                    <div class="flex items-center justify-between text-xs">
                      <span class="text-slate-400">Kondisi Fisik Properti:</span>
                      <span class="font-bold ${condPercent > 70 ? 'text-emerald-400' : (condPercent > 40 ? 'text-amber-400' : 'text-rose-400')}">
                        ${condLabel}% ${cond >= 99.95 ? 'Prima' : (cond > 70 ? 'Baik' : 'Butuh Renovasi')}
                      </span>
                    </div>
                    <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div class="h-full ${condPercent > 70 ? 'bg-emerald-400' : (condPercent > 40 ? 'bg-amber-400' : 'bg-rose-500')} transition-all" style="width: ${cond.toFixed(1)}%"></div>
                    </div>
                  </div>

                  <!-- Upgrade Fasilitas: Furnitur & Internet -->
                  <div class="grid grid-cols-2 gap-2 pt-1">
                    ${pData.furnished ? `
                      <div class="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center">
                        <span class="text-xs text-emerald-400 font-bold block">✓ Tempat Tidur</span>
                        <span class="text-[10px] text-slate-400">+25% Sewa</span>
                      </div>
                    ` : `
                      <button onclick="game.buyPropertyFurniture('${prop.id}')" class="btn-press p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-center">
                        <span class="text-xs font-bold block">+ Tempat Tidur</span>
                        <span class="text-[10px] text-emerald-400 font-semibold">${this.formatCompact(furnCost)}</span>
                      </button>
                    `}

                    ${pData.internet ? `
                      <div class="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center">
                        <span class="text-xs text-emerald-400 font-bold block">✓ Internet Cepat</span>
                        <span class="text-[10px] text-slate-400">+15% Sewa</span>
                      </div>
                    ` : `
                      <button onclick="game.buyPropertyInternet('${prop.id}')" class="btn-press p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-center">
                        <span class="text-xs font-bold block">+ Pasang Internet</span>
                        <span class="text-[10px] text-emerald-400 font-semibold">${this.formatCompact(netCost)}</span>
                      </button>
                    `}
                  </div>

                  <!-- Action Buttons: Servis & Jual -->
                  <div class="flex items-center gap-2 pt-1 border-t border-slate-800">
                    <button onclick="game.serviceProperty('${prop.id}')" class="btn-press flex-1 py-1.5 rounded-xl ${condPercent < 100 ? 'bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/40' : 'bg-slate-800/40 text-slate-500 border border-slate-800 cursor-not-allowed'} text-xs font-bold">
                      🔧 Servis Perbaikan (${this.formatCompact(serviceCost)})
                    </button>
                    <button onclick="game.sellProperty('${prop.id}')" class="btn-press px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-900/30 text-slate-300 hover:text-rose-300 border border-slate-700 text-xs font-bold">
                      Jual Properti (${this.formatCompact(Math.round(prop.price * 0.9))})
                    </button>
                  </div>
                </div>
              </div>
            `;
          }).join('');
        }
      }
    }

    // 2. RENDER CATALOG VIEW
    else {
      if (portView) portView.classList.add('hidden');
      if (catView) catView.classList.remove('hidden');

      if (catCont) {
        // Ambil hanya properti yang belum dimiliki (count === 0), properti yang sudah dibeli langsung dihilangkan dari katalog
        const unownedProps = REAL_ESTATE_CATALOG.filter(prop => {
          const pData = this.getPropertyData(prop.id);
          return (pData.count || 0) === 0;
        });

        const totalUnownedAll = unownedProps.length;
        const totalUnownedDom = unownedProps.filter(p => p.group === 'domestik').length;
        const totalUnownedGlob = unownedProps.filter(p => p.group === 'global').length;

        const filtered = unownedProps.filter(prop => {
          if (this.realEstateFilter === 'domestik') return prop.group === 'domestik';
          if (this.realEstateFilter === 'global') return prop.group === 'global';
          return true;
        });

        let html = `
          <div class="flex items-center gap-1.5 mb-3 overflow-x-auto pb-1">
            <button onclick="game.setRealEstateFilter('all')" class="px-3 py-1 rounded-xl text-xs font-bold transition ${this.realEstateFilter === 'all' ? 'bg-emerald-500 text-slate-950 font-black' : 'bg-slate-800 text-slate-400 hover:text-white'}">
              Semua (${totalUnownedAll})
            </button>
            <button onclick="game.setRealEstateFilter('domestik')" class="px-3 py-1 rounded-xl text-xs font-bold transition ${this.realEstateFilter === 'domestik' ? 'bg-emerald-500 text-slate-950 font-black' : 'bg-slate-800 text-slate-400 hover:text-white'}">
              🇮🇩 Domestik (${totalUnownedDom})
            </button>
            <button onclick="game.setRealEstateFilter('global')" class="px-3 py-1 rounded-xl text-xs font-bold transition ${this.realEstateFilter === 'global' ? 'bg-emerald-500 text-slate-950 font-black' : 'bg-slate-800 text-slate-400 hover:text-white'}">
              🌍 Internasional (${totalUnownedGlob})
            </button>
          </div>
        `;

        if (filtered.length === 0) {
          html += `
            <div class="glass-panel p-6 rounded-2xl border border-slate-800 text-center space-y-3">
              <div class="text-4xl">🏆</div>
              <h4 class="font-bold text-white text-sm">Semua Properti Telah Terjual!</h4>
              <p class="text-xs text-slate-400">Seluruh unit properti pada kategori ini telah Anda miliki. Cek dan kelola properti Anda di portofolio!</p>
              <button onclick="game.setPropertyView('portfolio')" class="btn-press px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/20">
                ← Kembali ke Portofolio Properti
              </button>
            </div>
          `;
        } else {
          filtered.forEach(prop => {
            const canAfford = this.state.cash >= prop.price;

            html += `
              <div class="glass-panel rounded-2xl border border-slate-800 overflow-hidden mb-3.5 card-transition shadow-lg">
                <div class="relative h-32 w-full bg-slate-800 overflow-hidden">
                  <img src="${prop.image}" alt="${prop.name}" class="w-full h-full object-cover hover:scale-105 transition duration-500" onerror="this.style.display='none'">
                  <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent"></div>
                  
                  <div class="absolute top-2 left-2 flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-950/80 backdrop-blur-md border border-slate-700/60 text-[11px] font-semibold text-slate-300">
                    <span>${prop.icon}</span>
                    <span>📍 ${prop.location}</span>
                  </div>

                  <div class="absolute top-2 right-2">
                    <span class="text-xs px-2.5 py-1 rounded-full bg-slate-900/80 text-emerald-400 border border-emerald-500/30 font-bold text-[11px]">
                      Tersedia 1 Unit Eksklusif
                    </span>
                  </div>

                  <div class="absolute bottom-2 left-3 right-3">
                    <h4 class="font-extrabold text-white text-base leading-tight drop-shadow-md">${prop.name}</h4>
                  </div>
                </div>

                <div class="p-3 pt-2">
                  <div class="grid grid-cols-2 gap-2 text-xs mb-2.5 p-2 rounded-xl bg-slate-950 border border-slate-800/80">
                    <div>
                      <span class="text-slate-400 text-[10px] block">Sewa Kotor Dasar:</span>
                      <span class="font-bold text-emerald-400">+${this.formatCompact(prop.hourlyRent)}/jam</span>
                    </div>
                    <div class="text-right">
                      <span class="text-slate-400 text-[10px] block">Biaya Perawatan:</span>
                      <span class="font-bold text-rose-400">-${this.formatCompact(prop.hourlyMaintenance || (prop.hourlyRent * 0.12))}/jam</span>
                    </div>
                  </div>

                  <div class="flex items-center justify-between text-xs mb-2.5">
                    <span class="text-slate-400 text-[11px]">Harga Properti:</span>
                    <span class="font-black text-white text-sm">${this.formatMoney(prop.price)}</span>
                  </div>

                  <button onclick="game.buyProperty('${prop.id}')" class="btn-press w-full py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-md ${
                    canAfford
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold shadow-emerald-500/20'
                      : 'bg-slate-800/80 text-slate-400 border border-slate-700 hover:bg-slate-700'
                  }">
                    <span>Beli Properti Ini</span>
                    <span class="opacity-80">(${this.formatCompact(prop.price)})</span>
                  </button>
                </div>
              </div>
            `;
          });
        }

        catCont.innerHTML = html;
      }
    }
  },

  renderLuxury() {
    const dashboardView = document.getElementById('luxury-view-dashboard');
    const subView = document.getElementById('luxury-view-sub');
    if (!dashboardView || !subView) return;

    if (this.luxurySubView) {
      dashboardView.classList.add('hidden');
      subView.classList.remove('hidden');
      this.renderLuxurySubView();
    } else {
      dashboardView.classList.remove('hidden');
      subView.classList.add('hidden');
      this.renderLuxuryDashboard();
    }
  },

  setLuxuryView(view) {
    if (view === 'catalog') {
      this.openLuxuryShop('car');
    } else {
      this.closeLuxurySubView();
    }
  },

  setLuxuryFilter(filter) {
    this.luxuryFilter = filter;
    this.renderLuxury();
  },

  openLuxuryFacility(facility) {
    this.luxurySubView = { type: 'facility', facility };
    this.renderLuxury();
  },

  openLuxuryShop(shopType) {
    this.luxurySubView = { type: 'shop', shopType };
    this.renderLuxury();
  },

  openLuxuryResidence() {
    this.luxurySubView = { type: 'residence' };
    this.renderLuxury();
  },

  openLuxuryFoundation() {
    this.luxurySubView = { type: 'foundation' };
    this.renderLuxury();
  },

  openLuxuryCollection(collKey) {
    this.luxurySubView = { type: 'collection', collKey };
    this.renderLuxury();
  },

  closeLuxurySubView() {
    this.luxurySubView = null;
    this.renderLuxury();
  },

  renderLuxuryDashboard() {
    const container = document.getElementById('luxury-view-dashboard');
    if (!container) return;

    const owned = (this.state.luxury || []).map(id => LUXURY_CATALOG.find(x => x.id === id)).filter(Boolean);
    const garageCount = owned.filter(x => x.type === 'car' || x.type === 'moto').length;
    const hangarCount = owned.filter(x => x.type === 'flight').length;
    const harborCount = owned.filter(x => x.type === 'yacht').length;
    const islandCount = owned.filter(x => x.type === 'island').length;

    const resLevel = this.state.residenceLevel || 0;
    const resTier = (resLevel > 0 && typeof RESIDENCE_TIERS !== 'undefined' && RESIDENCE_TIERS[resLevel - 1])
      ? RESIDENCE_TIERS[resLevel - 1]
      : null;
    const firstResTier = (typeof RESIDENCE_TIERS !== 'undefined' && RESIDENCE_TIERS[0]) || { price: 2500000000 };

    const colls = this.state.collections || {};
    const coinsCount = (colls.coins || []).length;
    const paintingsCount = (colls.paintings || []).length;
    const uniqueCount = (colls.unique || []).length;
    const retroCount = (colls.retro_cars || []).length;
    const jewelsCount = (colls.jewels || []).length;
    const stampsCount = (colls.stamps || []).length;

    const fndStatus = this.getFoundationStatus();

    // Calculate total prestige from all luxury & collections & residence & foundation
    let totalPrestige = (resTier ? (resTier.prestige || 0) : 0) + (fndStatus.totalPrestige || 0);
    owned.forEach(x => totalPrestige += (x.prestige || 0));
    if (typeof COLLECTIONS_CATALOG !== 'undefined') {
      Object.entries(colls).forEach(([k, arr]) => {
        if (Array.isArray(arr) && COLLECTIONS_CATALOG[k]) {
          arr.forEach(itemId => {
            const it = COLLECTIONS_CATALOG[k].find(x => x.id === itemId);
            if (it) totalPrestige += (it.prestige || 0);
          });
        }
      });
    }

    container.innerHTML = `
      <!-- 1. Header -->
      <div class="flex items-center justify-between pt-1">
        <h1 class="text-2xl font-black text-white tracking-tight">Items</h1>
        <div class="px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-[11px] font-bold text-amber-400">
          ⭐ ${totalPrestige.toLocaleString()} Prestise
        </div>
      </div>

      <!-- 2. Facilities Row (Garage, Hangar, Harbor, Island) -->
      <div class="grid grid-cols-4 gap-2">
        <!-- Garage -->
        <div onclick="game.openLuxuryFacility('garage')" class="btn-press group relative h-28 rounded-2xl overflow-hidden cursor-pointer shadow-lg border border-slate-800 bg-slate-900 hover:border-slate-600 transition">
          <img src="images/facility_garage.jpg" alt="Garage" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
          <div class="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/30 to-black/20 flex flex-col justify-end p-1.5 text-center">
            <div class="text-xs font-black text-white drop-shadow">Garage</div>
            <div class="text-[9px] text-slate-300 font-bold mt-0.5">${garageCount} aset</div>
          </div>
        </div>

        <!-- Hangar -->
        <div onclick="game.openLuxuryFacility('hangar')" class="btn-press group relative h-28 rounded-2xl overflow-hidden cursor-pointer shadow-lg border border-slate-800 bg-slate-900 hover:border-slate-600 transition">
          <img src="images/facility_hangar.jpg" alt="Hangar" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
          <div class="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/30 to-black/20 flex flex-col justify-end p-1.5 text-center">
            <div class="text-xs font-black text-white drop-shadow">Hangar</div>
            <div class="text-[9px] text-slate-300 font-bold mt-0.5">${hangarCount} aset</div>
          </div>
        </div>

        <!-- Harbor -->
        <div onclick="game.openLuxuryFacility('harbor')" class="btn-press group relative h-28 rounded-2xl overflow-hidden cursor-pointer shadow-lg border border-slate-800 bg-slate-900 hover:border-slate-600 transition">
          <img src="images/facility_harbor.jpg" alt="Harbor" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
          <div class="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/30 to-black/20 flex flex-col justify-end p-1.5 text-center">
            <div class="text-xs font-black text-white drop-shadow">Harbor</div>
            <div class="text-[9px] text-slate-300 font-bold mt-0.5">${harborCount} aset</div>
          </div>
        </div>

        <!-- Island (Pulau Pribadi) -->
        <div onclick="game.openLuxuryFacility('island')" class="btn-press group relative h-28 rounded-2xl overflow-hidden cursor-pointer shadow-lg border border-teal-500/40 bg-slate-900 hover:border-teal-400 transition">
          <img src="images/facility_island.jpg" alt="Island" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
          <div class="absolute inset-0 bg-gradient-to-t from-teal-950/95 via-teal-950/30 to-black/20 flex flex-col justify-end p-1.5 text-center">
            <div class="text-xs font-black text-white drop-shadow">Island</div>
            <div class="text-[9px] text-teal-200 font-bold mt-0.5">${islandCount} pulau</div>
          </div>
        </div>
      </div>

      <!-- 3. Showrooms Row (Car Showroom, Aircraft Shop, Yacht Shop, Island Shop) -->
      <div class="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-1.5 flex gap-1 shadow-md">
        <button onclick="game.openLuxuryShop('car')" class="btn-press flex-1 py-2 px-0.5 rounded-xl flex flex-col items-center justify-center gap-1 hover:bg-slate-800 text-slate-300 transition">
          <svg class="w-6 h-6 text-slate-300 stroke-[1.5]" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M3 9l1-4h16l1 4M3 9v11a1 1 0 001 1h16a1 1 0 001-1V9M3 9h18M8 14h.01M16 14h.01M9 18h6"/>
          </svg>
          <span class="text-[10px] font-bold text-center leading-tight">Car Showroom</span>
        </button>

        <button onclick="game.openLuxuryShop('flight')" class="btn-press flex-1 py-2 px-0.5 rounded-xl flex flex-col items-center justify-center gap-1 hover:bg-slate-800 text-slate-300 transition">
          <svg class="w-6 h-6 text-slate-300 stroke-[1.5]" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M3 21h18M4 18V8l8-5 8 5v10M12 7v10M8 12l4 3 4-3"/>
          </svg>
          <span class="text-[10px] font-bold text-center leading-tight">Aircraft Shop</span>
        </button>

        <button onclick="game.openLuxuryShop('yacht')" class="btn-press flex-1 py-2 px-0.5 rounded-xl flex flex-col items-center justify-center gap-1 bg-blue-600/30 text-blue-200 border border-blue-500/40 hover:bg-blue-600/40 transition">
          <svg class="w-6 h-6 text-blue-300 stroke-[1.5]" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M2 17l20 2-4-8-7-6-1 7-4 5zM4 21c3-1 6-1 8 0 3-1 6-1 8 0"/>
          </svg>
          <span class="text-[10px] font-bold text-center leading-tight">Yacht Shop</span>
        </button>

        <button onclick="game.openLuxuryShop('island')" class="btn-press flex-1 py-2 px-0.5 rounded-xl flex flex-col items-center justify-center gap-1 bg-teal-600/20 text-teal-200 border border-teal-500/30 hover:bg-teal-600/40 transition">
          <div class="text-xl leading-none">🏝️</div>
          <span class="text-[10px] font-bold text-center leading-tight">Island Shop</span>
        </button>
      </div>

      <!-- 4. Residence (Split Card: Mansion on Left, Teal Status Box on Right) -->
      <div onclick="game.openLuxuryResidence()" class="btn-press group relative rounded-2xl overflow-hidden border border-teal-500/30 shadow-xl cursor-pointer hover:border-teal-400/60 transition flex flex-row h-36">
        <!-- Left: Mansion Photo -->
        <div class="w-[44%] relative overflow-hidden bg-slate-900">
          <img src="images/residence_mansion.jpg" alt="Residence" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
        </div>

        <!-- Right: Teal Gradient Box -->
        <div class="w-[56%] bg-gradient-to-br from-[#0e5c74] via-[#0b4d63] to-[#043344] p-3 flex flex-col justify-between text-white">
          <div class="text-center font-bold text-teal-100 text-xs tracking-wider">
            Residence
          </div>

          <!-- Milestones Row -->
          <div class="space-y-1">
            <div class="flex items-center justify-around text-xs">
              <span title="Gold Tier" class="${resLevel >= 1 ? 'opacity-100 scale-110' : 'opacity-40'} transition">🧱</span>
              <span title="Silver Tier" class="${resLevel >= 4 ? 'opacity-100 scale-110' : 'opacity-40'} transition">🏛️</span>
              <span title="Diamond Tier" class="${resLevel >= 7 ? 'opacity-100 scale-110' : 'opacity-40'} transition">💎</span>
            </div>
            <div class="grid grid-cols-3 gap-1">
              <div class="h-1 rounded-full ${resLevel >= 1 ? 'bg-amber-400' : 'bg-teal-900/60'}"></div>
              <div class="h-1 rounded-full ${resLevel >= 4 ? 'bg-slate-200' : 'bg-teal-900/60'}"></div>
              <div class="h-1 rounded-full ${resLevel >= 7 ? 'bg-cyan-400' : 'bg-teal-900/60'}"></div>
            </div>
          </div>

          <!-- Level & Valuation -->
          <div class="text-center space-y-0.5">
            ${resLevel > 0 && resTier ? `
              <div class="text-sm font-black text-teal-200 flex items-center justify-center gap-1">
                <span class="text-base font-bold">⇧</span>
                <span>${resLevel}</span>
              </div>
              <div class="text-base font-black text-white tracking-tight drop-shadow">
                ${this.formatCompact(resTier.price)}
              </div>
            ` : `
              <div class="text-xs font-extrabold text-amber-300 flex items-center justify-center gap-1">
                <span>🔒 Belum Dibeli</span>
              </div>
              <div class="text-xs font-black text-white tracking-tight drop-shadow">
                Mulai ${this.formatCompact(firstResTier.price)}
              </div>
            `}
          </div>
        </div>
      </div>

      <!-- 4b. Foundation (Yayasan Filantropi) -->
      <div onclick="game.openLuxuryFoundation()" class="btn-press relative rounded-2xl p-4 bg-gradient-to-r from-indigo-950/90 via-slate-900/95 to-emerald-950/80 border ${fndStatus.founded ? 'border-emerald-400/40' : 'border-indigo-400/35'} flex items-center justify-between gap-3 cursor-pointer shadow-lg hover:border-emerald-400/60 transition">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-2xl shrink-0">
            ${fndStatus.founded ? fndStatus.tier.icon : '🏛️'}
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="font-black text-white text-sm truncate">${fndStatus.founded ? fndStatus.name : 'Foundation'}</span>
              <span class="px-1.5 py-0.5 rounded-md text-[9px] font-black ${fndStatus.founded ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'}">
                ${fndStatus.founded ? `Lvl ${fndStatus.tier.level}` : 'Belum Dibuat'}
              </span>
            </div>
            <div class="text-[11px] text-slate-300 mt-0.5">
              ${fndStatus.founded
                ? `Total Donasi: ${this.formatCompact(fndStatus.totalDonated)} • ⭐ +${fndStatus.totalPrestige.toLocaleString()}`
                : 'Dirikan yayasan filantropi & bangun warisan sosial'}
            </div>
          </div>
        </div>
        <span class="text-xs font-black ${fndStatus.founded ? 'text-emerald-400' : 'text-indigo-300'} shrink-0">
          ${fndStatus.founded ? 'Kelola →' : 'Buat →'}
        </span>
      </div>

      <!-- 5. Collections (2-Column Grid of 6 Categories) -->
      <div class="space-y-2 pt-1">
        <div class="flex items-center justify-between">
          <h2 class="text-base font-black text-white">Collections</h2>
          <span class="text-[11px] text-slate-400 font-semibold">${coinsCount + paintingsCount + uniqueCount + retroCount + jewelsCount + stampsCount} of 107 total</span>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <!-- Coins -->
          <div onclick="game.openLuxuryCollection('coins')" class="btn-press group bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition shadow-md">
            <div class="w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center text-4xl mb-2 group-hover:scale-110 transition-transform">
              🪙
            </div>
            <div class="font-bold text-white text-sm">Coins</div>
            <div class="text-xs text-slate-400 font-medium mt-0.5">${coinsCount} of 20</div>
          </div>

          <!-- Paintings -->
          <div onclick="game.openLuxuryCollection('paintings')" class="btn-press group bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition shadow-md">
            <div class="w-16 h-16 rounded-2xl bg-rose-500/10 flex items-center justify-center text-4xl mb-2 group-hover:scale-110 transition-transform">
              🎨
            </div>
            <div class="font-bold text-white text-sm">Paintings</div>
            <div class="text-xs text-slate-400 font-medium mt-0.5">${paintingsCount} of 25</div>
          </div>

          <!-- Unique items -->
          <div onclick="game.openLuxuryCollection('unique')" class="btn-press group bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition shadow-md">
            <div class="w-16 h-16 rounded-2xl bg-purple-500/10 flex items-center justify-center text-4xl mb-2 group-hover:scale-110 transition-transform">
              🔮
            </div>
            <div class="font-bold text-white text-sm">Unique items</div>
            <div class="text-xs text-slate-400 font-medium mt-0.5">${uniqueCount} of 5</div>
          </div>

          <!-- Retro cars -->
          <div onclick="game.openLuxuryCollection('retro_cars')" class="btn-press group bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition shadow-md">
            <div class="w-16 h-16 rounded-2xl bg-blue-500/10 flex items-center justify-center text-4xl mb-2 group-hover:scale-110 transition-transform">
              🚗
            </div>
            <div class="font-bold text-white text-sm">Retro cars</div>
            <div class="text-xs text-slate-400 font-medium mt-0.5">${retroCount} of 20</div>
          </div>

          <!-- Jewels -->
          <div onclick="game.openLuxuryCollection('jewels')" class="btn-press group bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition shadow-md">
            <div class="w-16 h-16 rounded-2xl bg-yellow-500/10 flex items-center justify-center text-4xl mb-2 group-hover:scale-110 transition-transform">
              👑
            </div>
            <div class="font-bold text-white text-sm">Jewels</div>
            <div class="text-xs text-slate-400 font-medium mt-0.5">${jewelsCount} of 22</div>
          </div>

          <!-- Stamps -->
          <div onclick="game.openLuxuryCollection('stamps')" class="btn-press group bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition shadow-md">
            <div class="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-4xl mb-2 group-hover:scale-110 transition-transform">
              📮
            </div>
            <div class="font-bold text-white text-sm">Stamps</div>
            <div class="text-xs text-slate-400 font-medium mt-0.5">${stampsCount} of 15</div>
          </div>
        </div>
      </div>
    `;
  },

  renderLuxurySubView() {
    const container = document.getElementById('luxury-view-sub');
    if (!container || !this.luxurySubView) return;

    const sub = this.luxurySubView;

    // Header Back Button template
    const renderSubHeader = (title, subtitle = '') => `
      <div class="flex items-center justify-between pb-3 border-b border-slate-800">
        <button onclick="game.closeLuxurySubView()" class="btn-press px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs flex items-center gap-1.5">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg>
          <span>Items</span>
        </button>
        <div class="text-right">
          <h2 class="text-sm font-black text-white">${title}</h2>
          ${subtitle ? `<div class="text-[10px] text-amber-400 font-semibold">${subtitle}</div>` : ''}
        </div>
      </div>
    `;

    // 1. Facility Sub-View
    if (sub.type === 'facility') {
      const facilityTitles = {
        garage: 'Garage (Garasi Mobil & Motor)',
        hangar: 'Hangar (Armada Pesawat & Heli)',
        harbor: 'Harbor (Dermaga Yacht & Superyacht)',
        island: 'Island Sanctuary (Koleksi Pulau Pribadi)'
      };
      const title = facilityTitles[sub.facility] || 'Facility';

      const filterType = lux => {
        if (sub.facility === 'garage') return lux.type === 'car' || lux.type === 'moto';
        if (sub.facility === 'hangar') return lux.type === 'flight';
        if (sub.facility === 'harbor') return lux.type === 'yacht';
        if (sub.facility === 'island') return lux.type === 'island';
        return true;
      };

      const shopMapping = { garage: 'car', hangar: 'flight', harbor: 'yacht', island: 'island' };
      const targetShop = shopMapping[sub.facility] || 'car';

      const owned = (this.state.luxury || []).map(id => LUXURY_CATALOG.find(x => x.id === id)).filter(Boolean).filter(filterType);

      let html = renderSubHeader(title, `${owned.length} Aset Dimiliki`);

      if (owned.length === 0) {
        const facilityIcons = { garage: '🏎️', hangar: '✈️', harbor: '🛥️', island: '🏝️' };
        const facilityShopNames = { car: 'Car Showroom', flight: 'Aircraft Shop', yacht: 'Yacht Shop', island: 'Island Shop' };
        html += `
          <div class="glass-panel p-8 rounded-2xl border border-slate-800 text-center space-y-3 mt-4">
            <div class="text-4xl">${facilityIcons[sub.facility] || '🏝️'}</div>
            <h3 class="font-bold text-white text-sm">${title} Masih Kosong</h3>
            <p class="text-xs text-slate-400 leading-relaxed max-w-xs mx-auto">
              ${sub.facility === 'island' 
                ? 'Anda belum memiliki pulau pribadi sendiri. Kunjungi Island Shop untuk memiliki pulau atol karang, laguna tropis, hingga megastruktur pulau buatan!' 
                : 'Anda belum memarkir aset di fasilitas ini. Kunjungi showroom untuk memilih dan membeli armada prestisius!'}
            </p>
            <button onclick="game.openLuxuryShop('${targetShop}')" class="btn-press px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-md shadow-amber-400/20">
              🛒 Buka ${facilityShopNames[targetShop] || 'Showroom'}
            </button>
          </div>
        `;
      } else {
        html += `<div class="space-y-3 mt-3">`;
        owned.forEach(lux => {
          const sellVal = Math.round(lux.price * 0.75);
          html += `
            <div class="glass-panel rounded-2xl border border-amber-400/40 bg-gradient-to-b from-amber-500/10 to-transparent overflow-hidden shadow-lg card-transition">
              <div class="relative h-36 w-full bg-slate-800 overflow-hidden">
                <img src="${lux.image}" alt="${lux.name}" class="w-full h-full object-cover" onerror="this.src='images/facility_island.jpg'">
                <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent"></div>
                <div class="absolute top-2 left-2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/85 backdrop-blur-md border border-amber-500/40 text-[11px] font-bold text-amber-300">
                  <span>⭐</span>
                  <span>+${lux.prestige.toLocaleString()} Prestise</span>
                </div>
                <div class="absolute bottom-2 left-3 right-3">
                  <div class="text-[11px] text-amber-300 font-semibold uppercase">${lux.category}</div>
                  <h4 class="font-black text-white text-base leading-tight drop-shadow-md">${lux.name}</h4>
                </div>
              </div>

              <div class="p-3 pt-2.5 flex items-center justify-between gap-3">
                <div>
                  <div class="text-[11px] text-slate-400">Valuasi Saat Ini</div>
                  <div class="font-extrabold text-white text-sm">${this.formatMoney(lux.price)}</div>
                </div>
                <div class="flex items-center gap-2">
                  <span class="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold">✓ Dimiliki</span>
                  <button onclick="game.sellLuxury('${lux.id}')" class="btn-press px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-900/40 text-slate-300 hover:text-rose-300 border border-slate-700 text-xs font-bold" title="Jual kembali seharga 75% nilai perolehan">
                    Jual (${this.formatCompact(sellVal)})
                  </button>
                </div>
              </div>
            </div>
          `;
        });
        html += `</div>`;
      }
      container.innerHTML = html;
      return;
    }

    // 2. Shop Sub-View
    if (sub.type === 'shop') {
      const shopTitles = {
        car: 'Car Showroom (Mobil & Motor Sport)',
        flight: 'Aircraft Shop (Jet Pribadi & Helikopter)',
        yacht: 'Yacht Shop (Yacht & Superyacht Mewah)',
        island: 'Island Shop (Agensi Pulau Pribadi Dunia)'
      };
      const title = shopTitles[sub.shopType] || 'Showroom';

      const filterType = lux => {
        if (sub.shopType === 'car') return lux.type === 'car' || lux.type === 'moto';
        if (sub.shopType === 'flight') return lux.type === 'flight';
        if (sub.shopType === 'yacht') return lux.type === 'yacht';
        if (sub.shopType === 'island') return lux.type === 'island';
        return true;
      };

      const catalog = LUXURY_CATALOG.filter(filterType);

      let html = renderSubHeader(title, `${catalog.length} ${sub.shopType === 'island' ? 'Pulau' : 'Model'} Tersedia`);
      html += `<div class="space-y-3 mt-3">`;

      catalog.forEach(lux => {
        const isOwned = (this.state.luxury || []).includes(lux.id);
        const canAfford = this.state.cash >= lux.price;

        html += `
          <div class="glass-panel rounded-2xl border ${isOwned ? 'border-amber-400/40 bg-gradient-to-b from-amber-500/5 to-transparent' : 'border-slate-800'} overflow-hidden shadow-lg card-transition">
            <div class="relative h-36 w-full bg-slate-800 overflow-hidden">
              <img src="${lux.image}" alt="${lux.name}" class="w-full h-full object-cover" onerror="this.src='images/facility_island.jpg'">
              <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent"></div>
              
              <div class="absolute top-2 left-2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/85 backdrop-blur-md border border-amber-500/40 text-[11px] font-bold text-amber-300">
                <span>⭐</span>
                <span>+${lux.prestige.toLocaleString()} Prestise</span>
              </div>

              <div class="absolute bottom-2 left-3 right-3">
                <div class="text-[11px] text-amber-300 font-semibold uppercase">${lux.category}</div>
                <h4 class="font-black text-white text-base leading-tight drop-shadow-md">${lux.name}</h4>
              </div>
            </div>

            <div class="p-3 pt-2.5 flex items-center justify-between gap-3">
              <div>
                <div class="text-[11px] text-slate-400">Harga Beli Baru</div>
                <div class="font-extrabold text-white text-sm">${this.formatMoney(lux.price)}</div>
              </div>

              <div>
                ${isOwned ? `
                  <span class="px-3.5 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-black flex items-center gap-1.5 shadow-sm">
                    <span>✓</span> Dimiliki
                  </span>
                ` : `
                  <button onclick="game.buyLuxury('${lux.id}')" class="btn-press px-4 py-2 rounded-xl text-xs font-black transition ${
                    canAfford
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md shadow-amber-400/20'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }">
                    Beli (${this.formatCompact(lux.price)})
                  </button>
                `}
              </div>
            </div>
          </div>
        `;
      });
      html += `</div>`;
      container.innerHTML = html;
      return;
    }

    // 3. Residence Sub-View
    if (sub.type === 'residence') {
      const curLevel = this.state.residenceLevel || 0;
      const curTier = (curLevel > 0 && typeof RESIDENCE_TIERS !== 'undefined' && RESIDENCE_TIERS[curLevel - 1])
        ? RESIDENCE_TIERS[curLevel - 1]
        : null;
      const nextTier = typeof RESIDENCE_TIERS !== 'undefined' ? RESIDENCE_TIERS[curLevel] : null;

      let html = renderSubHeader(
        'Residence Manager',
        curLevel > 0 ? `Tingkat ${curLevel} dari ${RESIDENCE_TIERS.length}` : 'Belum Memiliki Hunian'
      );

      // Hero Card of Current Residence
      html += `
        <div class="glass-panel rounded-2xl border border-teal-500/40 overflow-hidden mt-3 shadow-xl">
          <div class="relative h-44 w-full bg-slate-900 overflow-hidden">
            <img src="images/residence_mansion.jpg" alt="Mansion" class="w-full h-full object-cover ${curLevel === 0 ? 'opacity-65 grayscale-[30%]' : ''}">
            <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent"></div>
            <div class="absolute top-2 left-2 px-2.5 py-1 rounded-full ${curLevel > 0 ? 'bg-teal-950/80 border-teal-400/50 text-teal-300' : 'bg-slate-950/90 border-amber-400/50 text-amber-300'} backdrop-blur-md border text-[11px] font-bold">
              ${curLevel > 0 && curTier ? `Level ${curLevel}: ${curTier.name}` : '🔒 Belum Memiliki Residence'}
            </div>
            <div class="absolute bottom-2 left-3 right-3 flex items-center justify-between">
              <div>
                <div class="text-[10px] text-teal-300 uppercase font-bold tracking-wider">Valuasi Hunian</div>
                <div class="text-xl font-black text-white drop-shadow">${curTier ? this.formatMoney(curTier.price) : 'Rp 0'}</div>
              </div>
              <div class="text-right">
                <div class="text-[10px] text-amber-300 uppercase font-bold tracking-wider">Prestise</div>
                <div class="text-base font-black text-amber-400">⭐ ${curTier ? '+' + (curTier.prestige || 0).toLocaleString() : '0'}</div>
              </div>
            </div>
          </div>

          <!-- Buy / Upgrade Next Tier Section -->
          <div class="p-4 bg-slate-900/90 border-t border-slate-800">
            ${nextTier ? `
              <div class="space-y-3">
                <div class="flex items-center justify-between">
                  <div>
                    <span class="text-[10px] text-slate-400 uppercase font-bold">${curLevel === 0 ? 'Beli Hunian Pertama' : 'Upgrade Berikutnya'}</span>
                    <h4 class="font-black text-white text-sm">Level ${curLevel + 1}: ${nextTier.name}</h4>
                  </div>
                  <div class="text-right">
                    <span class="text-[10px] text-slate-400 uppercase font-bold">${curLevel === 0 ? 'Bonus Prestise' : 'Prestise Baru'}</span>
                    <div class="text-xs font-black text-amber-400">⭐ +${nextTier.prestige.toLocaleString()}</div>
                  </div>
                </div>

                <button onclick="game.upgradeResidence()" class="btn-press w-full py-2.5 rounded-xl font-black text-xs transition ${
                  this.state.cash >= nextTier.price
                    ? 'bg-gradient-to-r from-teal-500 to-emerald-500 text-slate-950 shadow-lg shadow-teal-500/20 hover:brightness-110'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }">
                  ${curLevel === 0 ? `Beli Residence (${this.formatCompact(nextTier.price)})` : `Tingkatkan Hunian (${this.formatCompact(nextTier.price)})`}
                </button>
              </div>
            ` : `
              <div class="text-center py-2 text-emerald-400 font-bold text-xs">
                🏆 Anda telah mencapai Tingkat Tempat Tinggal Tertinggi (Maharaja Estate)!
              </div>
            `}
          </div>
        </div>

        <!-- All Tiers Progression List -->
        <div class="space-y-2 mt-4">
          <h3 class="text-xs uppercase font-extrabold text-slate-400 tracking-wider">Daftar Tingkat Tempat Tinggal</h3>
          <div class="space-y-2">
      `;

      RESIDENCE_TIERS.forEach(t => {
        const isCurrent = curLevel > 0 && t.level === curLevel;
        const isUnlocked = curLevel > 0 && t.level <= curLevel;
        html += `
          <div class="p-3 rounded-2xl border ${isCurrent ? 'bg-teal-500/10 border-teal-500/50' : (isUnlocked ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-950/40 border-slate-900 opacity-60')} flex items-center justify-between">
            <div class="flex items-center gap-3">
              <span class="text-xl">${t.icon || '🏡'}</span>
              <div>
                <div class="font-bold text-xs text-white flex items-center gap-1.5">
                  <span>Level ${t.level}: ${t.name}</span>
                  ${isCurrent ? '<span class="px-1.5 py-0.5 rounded-md bg-teal-500/30 text-teal-300 text-[9px] font-black">Hadir</span>' : ''}
                </div>
                <div class="text-[10px] text-slate-400">${this.formatMoney(t.price)} • ⭐ +${t.prestige.toLocaleString()} prestise</div>
              </div>
            </div>
            <div>
              ${isUnlocked ? '<span class="text-emerald-400 font-bold text-xs">✓ Terbuka</span>' : '<span class="text-slate-500 text-xs">🔒 Terkunci</span>'}
            </div>
          </div>
        `;
      });

      html += `
          </div>
        </div>
      `;

      container.innerHTML = html;
      return;
    }

    // 3b. Foundation (Yayasan Filantropi) Sub-View
    if (sub.type === 'foundation') {
      const cfg = typeof FOUNDATION_CONFIG !== 'undefined'
        ? FOUNDATION_CONFIG
        : { foundingCost: 5000000000, defaultName: 'Yayasan Filantropi Nusantara' };
      const causes = typeof FOUNDATION_CAUSES !== 'undefined' ? FOUNDATION_CAUSES : [];
      const tiers = typeof FOUNDATION_TIERS !== 'undefined' ? FOUNDATION_TIERS : [];
      const fnd = this.getFoundationStatus();

      let html = renderSubHeader(
        'Foundation (Yayasan)',
        fnd.founded ? `Level ${fnd.tier.level}: ${fnd.tier.title}` : 'Belum Didirikan'
      );

      if (!fnd.founded) {
        const canAfford = this.state.cash >= cfg.foundingCost;
        html += `
          <div class="glass-panel p-5 rounded-3xl border border-indigo-400/35 space-y-4 mt-3">
            <div class="text-center space-y-2">
              <div class="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500/25 to-emerald-500/20 border border-indigo-400/40 mx-auto flex items-center justify-center text-4xl shadow-lg">
                🏛️
              </div>
              <h3 class="text-lg font-black text-white">Dirikan Foundation Anda</h3>
              <p class="text-xs text-slate-300 leading-relaxed">
                Bangun yayasan filantropi pribadi untuk menyalurkan kekayaan ke pendidikan, kesehatan, lingkungan, dan bantuan kemanusiaan serta meraih prestise tinggi.
              </p>
            </div>

            <div class="space-y-1.5 text-xs">
              <label for="foundation-name-input" class="font-bold text-slate-200 block">Nama Foundation:</label>
              <input id="foundation-name-input" type="text" maxlength="48" placeholder="${cfg.defaultName}" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold text-xs focus:outline-none focus:border-emerald-400">
            </div>

            <div class="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
              <div class="flex justify-between">
                <span class="text-slate-400">Biaya Pendirian & Legalitas:</span>
                <span class="font-mono font-black text-amber-300">${this.formatMoney(cfg.foundingCost)}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400">Bonus Prestise Awal:</span>
                <span class="font-bold text-emerald-400">⭐ +${((tiers[0] && tiers[0].prestigeBonus) || 10000).toLocaleString()}</span>
              </div>
            </div>

            <button onclick="game.createFoundation()" class="btn-press w-full py-3 rounded-2xl font-black text-xs transition ${
              canAfford
                ? 'bg-gradient-to-r from-indigo-500 to-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20 hover:brightness-110'
                : 'bg-slate-800 text-slate-400 border border-slate-700'
            }">
              ${canAfford ? `🏛️ Buat Foundation (${this.formatCompact(cfg.foundingCost)})` : `Dana Belum Cukup (${this.formatCompact(cfg.foundingCost)})`}
            </button>
          </div>
        `;
      } else {
        const causesHtml = causes.map(c => {
          const donated = fnd.causes[c.id] || 0;
          return `
            <div class="glass-panel p-3.5 rounded-2xl border border-slate-800 space-y-2.5 text-xs">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="text-2xl shrink-0">${c.icon}</span>
                  <div class="min-w-0">
                    <h4 class="font-bold text-white text-xs">${c.name}</h4>
                    <p class="text-[10px] text-slate-400 leading-snug">${c.desc}</p>
                  </div>
                </div>
                <div class="text-right shrink-0">
                  <div class="text-[10px] text-slate-400">Tersalurkan</div>
                  <div class="font-mono font-bold text-emerald-400">${this.formatCompact(donated)}</div>
                </div>
              </div>
              <div class="grid grid-cols-4 gap-1.5">
                <button onclick="game.donateToFoundation('${c.id}', 1000000000)" class="btn-press py-1.5 rounded-lg bg-slate-800 hover:bg-emerald-500/20 hover:text-emerald-300 border border-slate-700 font-bold text-[10px]">1 M</button>
                <button onclick="game.donateToFoundation('${c.id}', 10000000000)" class="btn-press py-1.5 rounded-lg bg-slate-800 hover:bg-emerald-500/20 hover:text-emerald-300 border border-slate-700 font-bold text-[10px]">10 M</button>
                <button onclick="game.donateToFoundation('${c.id}', 100000000000)" class="btn-press py-1.5 rounded-lg bg-slate-800 hover:bg-emerald-500/20 hover:text-emerald-300 border border-slate-700 font-bold text-[10px]">100 M</button>
                <button onclick="game.donateToFoundation('${c.id}', 1000000000000)" class="btn-press py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 border border-emerald-500/40 font-black text-[10px]">1 T</button>
              </div>
              <button onclick="game.donateFoundationCustom('${c.id}')" class="btn-press w-full py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/30 text-indigo-300 font-bold text-[10px]">
                Salurkan Nominal Kustom di Atas
              </button>
            </div>
          `;
        }).join('');

        const historyHtml = fnd.donationHistory.length > 0
          ? fnd.donationHistory.slice(0, 8).map(h => `
              <div class="flex items-center justify-between py-1.5 border-b border-slate-800/70 last:border-0 text-[11px]">
                <span class="text-slate-200 truncate pr-2">${h.icon || '💝'} ${h.causeName}</span>
                <span class="font-mono font-bold text-emerald-400 shrink-0">${this.formatCompact(h.amount)}</span>
              </div>
            `).join('')
          : '<div class="text-[11px] text-slate-500 text-center py-2">Belum ada riwayat donasi.</div>';

        html += `
          <div class="glass-panel p-4 rounded-2xl border border-emerald-400/35 bg-gradient-to-br from-indigo-950/60 via-slate-900 to-emerald-950/40 space-y-3 mt-3">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="text-3xl shrink-0">${fnd.tier.icon}</span>
                <div class="min-w-0">
                  <div class="text-[10px] font-bold uppercase text-indigo-300">Level ${fnd.tier.level} • ${fnd.tier.title}</div>
                  <h3 class="font-black text-white text-sm leading-snug break-words">${fnd.name}</h3>
                </div>
              </div>
              <button onclick="game.renameFoundation()" class="btn-press px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[10px] font-bold shrink-0">
                ✏️ Ubah
              </button>
            </div>

            <div class="grid grid-cols-2 gap-2 text-xs">
              <div class="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <div class="text-[10px] text-slate-400">Total Donasi</div>
                <div class="font-mono font-black text-white">${this.formatCompact(fnd.totalDonated)}</div>
              </div>
              <div class="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <div class="text-[10px] text-slate-400">Total Prestise</div>
                <div class="font-mono font-black text-amber-400">⭐ +${fnd.totalPrestige.toLocaleString()}</div>
              </div>
            </div>

            ${fnd.nextTier ? `
              <div class="space-y-1 text-[11px]">
                <div class="flex justify-between">
                  <span class="text-slate-400">Menuju Level ${fnd.nextTier.level}: ${fnd.nextTier.title}</span>
                  <span class="font-mono font-bold text-emerald-400">${fnd.progressPct}%</span>
                </div>
                <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div class="h-full bg-gradient-to-r from-indigo-400 to-emerald-400 transition-all" style="width: ${fnd.progressPct}%"></div>
                </div>
                <div class="text-[10px] text-slate-400">Target: ${this.formatMoney(fnd.nextTier.minDonation)}</div>
              </div>
            ` : `
              <div class="text-center text-xs font-bold text-amber-300 py-1">
                👑 Level Tertinggi Tercapai! Warisan kemanusiaan abadi.
              </div>
            `}
          </div>

          ${(typeof FOUNDATION_FUNDING_PACKAGES !== 'undefined' ? FOUNDATION_FUNDING_PACKAGES : []).length > 0 ? `
          <div class="space-y-2.5 mt-3">
            <div class="flex items-center justify-between">
              <h4 class="text-xs uppercase font-extrabold text-indigo-300 tracking-wider">Pembiayaan Berulang</h4>
              <span class="text-[10px] text-slate-400 font-mono font-bold">${fnd.fundingCount}× • ${this.formatCompact(fnd.totalFunded)}</span>
            </div>
            ${(typeof FOUNDATION_FUNDING_PACKAGES !== 'undefined' ? FOUNDATION_FUNDING_PACKAGES : []).map(pkg => {
              const times = (fnd.fundingCounts && fnd.fundingCounts[pkg.id]) || 0;
              const canAffordPkg = this.state.cash >= pkg.cost;
              return `
                <div class="glass-panel p-3.5 rounded-2xl border border-indigo-500/30 space-y-2 text-xs">
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="text-2xl shrink-0">${pkg.icon}</span>
                      <div class="min-w-0">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <h4 class="font-bold text-white text-xs">${pkg.name}</h4>
                          <span class="px-1.5 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 text-[9px] font-black">Dibiayai: ${times}×</span>
                        </div>
                        <p class="text-[10px] text-slate-400 leading-snug mt-0.5">${pkg.desc}</p>
                      </div>
                    </div>
                    <div class="text-right shrink-0">
                      <div class="text-[10px] text-amber-400 font-bold">⭐ +${pkg.prestige.toLocaleString()}</div>
                      <div class="font-mono font-black text-white">${this.formatCompact(pkg.cost)}</div>
                    </div>
                  </div>
                  <button onclick="game.fundFoundationPackage('${pkg.id}')" class="btn-press w-full py-2 rounded-xl font-black text-xs transition ${
                    canAffordPkg
                      ? 'bg-gradient-to-r from-indigo-500 to-emerald-400 text-slate-950 shadow-md shadow-indigo-500/20 hover:brightness-110'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }">
                    ${times > 0 ? `🔁 Biayai Lagi (${this.formatCompact(pkg.cost)})` : `💳 Biayai (${this.formatCompact(pkg.cost)})`}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
          ` : ''}

          <div class="mt-3 p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-center gap-2 text-xs">
            <span class="text-slate-400 shrink-0 text-[11px]">Nominal Kustom:</span>
            <input id="foundation-custom-amount" type="number" min="0" step="any" placeholder="Mis. 50 (Miliar)" class="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono font-bold text-xs focus:outline-none focus:border-emerald-400">
            <span class="text-emerald-400 font-bold text-[11px] shrink-0">M</span>
          </div>

          <div class="space-y-2.5 mt-3">
            <h4 class="text-xs uppercase font-extrabold text-slate-400 tracking-wider">Program Donasi</h4>
            ${causesHtml}
          </div>

          <div class="glass-panel p-3.5 rounded-2xl border border-slate-800 mt-3 space-y-1">
            <h4 class="text-xs uppercase font-extrabold text-slate-400 tracking-wider mb-1.5">Riwayat Donasi Terbaru</h4>
            ${historyHtml}
          </div>
        `;
      }

      container.innerHTML = html;
      return;
    }

    // 4. Collection Sub-View
    if (sub.type === 'collection') {
      const collTitles = {
        coins: 'Koleksi Koin Kuno (Coins)',
        paintings: 'Galeri Mahakarya Lukisan (Paintings)',
        unique: 'Barang Unik & Artefak Langka (Unique items)',
        retro_cars: 'Koleksi Mobil Klasik Vintage (Retro cars)',
        jewels: 'Koleksi Perhiasan & Mahkota Monarki (Jewels)',
        stamps: 'Filateli Perangko Bersejarah (Stamps)'
      };
      const title = collTitles[sub.collKey] || 'Collections';
      const items = (typeof COLLECTIONS_CATALOG !== 'undefined' && COLLECTIONS_CATALOG[sub.collKey]) || [];
      const ownedIds = (this.state.collections && this.state.collections[sub.collKey]) || [];

      let html = renderSubHeader(title, `${ownedIds.length} of ${items.length} Dikoleksi`);
      html += `<div class="space-y-2.5 mt-3">`;

      items.forEach(it => {
        const isOwned = ownedIds.includes(it.id);
        const canAfford = this.state.cash >= it.price;
        const sellVal = Math.round(it.price * 0.75);

        html += `
          <div onclick="game.openCollectionItemModal('${sub.collKey}', '${it.id}')" class="glass-panel p-3.5 rounded-2xl border ${isOwned ? 'border-amber-400/40 bg-gradient-to-r from-amber-500/5 to-transparent' : 'border-slate-800/80'} flex items-center justify-between gap-3 shadow-md card-transition cursor-pointer hover:border-amber-400/60">
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <div class="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700/80 flex items-center justify-center shrink-0 overflow-hidden text-2xl">
                ${it.image ? `<img src="${it.image}" alt="${it.name}" class="w-full h-full object-cover">` : (it.icon || '💎')}
              </div>
              <div class="min-w-0 flex-1">
                <div class="font-extrabold text-xs text-white leading-snug break-words">${it.name}</div>
                <div class="text-[10px] text-amber-400 font-semibold mt-0.5">⭐ +${it.prestige.toLocaleString()} Prestise</div>
                <div class="text-[11px] font-bold text-slate-300">${this.formatMoney(it.price)}</div>
              </div>
            </div>

            <div class="shrink-0 flex items-center gap-1.5">
              ${isOwned ? `
                <span class="px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">✓ Dimiliki</span>
                <button onclick="event.stopPropagation(); game.sellCollectionItem('${sub.collKey}', '${it.id}')" class="btn-press px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-rose-900/40 text-slate-300 hover:text-rose-300 border border-slate-700 text-[10px] font-bold">
                  Lelang (${this.formatCompact(sellVal)})
                </button>
              ` : `
                <button onclick="event.stopPropagation(); game.buyCollectionItem('${sub.collKey}', '${it.id}')" class="btn-press px-3.5 py-1.5 rounded-xl font-black text-xs transition ${
                  canAfford
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md shadow-amber-400/20'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }">
                  Beli (${this.formatCompact(it.price)})
                </button>
              `}
            </div>
          </div>
        `;
      });

      html += `</div>`;
      container.innerHTML = html;
      return;
    }
  },

  renderStatsAndSettings() {
    const nw = this.calculateNetWorth();
    const rank = this.getCurrentRank();
    const hourly = this.calculateHourlyIncome();

    // Rincian Arus Kas Bersih per Jam
    const { rawBiz, rawStocks, rawProp } = this.getSectorRevenueBreakdown();
    const threshold = (GAME_CONFIG.TAX_CONFIG && GAME_CONFIG.TAX_CONFIG.MANDATORY_THRESHOLD) || 25000000;
    const rate = (GAME_CONFIG.TAX_CONFIG && GAME_CONFIG.TAX_CONFIG.RATE) || 0.05;

    let bizHourly = 0;
    if (!this.state.taxes?.business?.suspended) {
      bizHourly = rawBiz < threshold ? Math.round(rawBiz * (1 - rate)) : rawBiz;
    }
    let stocksHourly = 0;
    if (!this.state.taxes?.stocks?.suspended) {
      stocksHourly = rawStocks < threshold ? Math.round(rawStocks * (1 - rate)) : rawStocks;
    }
    let propHourly = 0;
    if (!this.state.taxes?.property?.suspended) {
      propHourly = rawProp < threshold ? Math.round(rawProp * (1 - rate)) : rawProp;
    }

    const stats = this.state.stats || {
      stockTradingProfit: 0,
      cryptoTradingProfit: 0,
      commodityTradingProfit: 0,
      dividendsEarned: 0,
      businessEarnings: 0,
      rentalEarnings: 0
    };

    const stockProfit = stats.stockTradingProfit || 0;
    const cryptoProfit = stats.cryptoTradingProfit || 0;
    const commodityProfit = stats.commodityTradingProfit || 0;
    const stockProfitClass = stockProfit > 0 ? 'text-emerald-400' : (stockProfit < 0 ? 'text-rose-400' : 'text-slate-400');
    const cryptoProfitClass = cryptoProfit > 0 ? 'text-emerald-400' : (cryptoProfit < 0 ? 'text-rose-400' : 'text-slate-400');
    const commodityProfitClass = commodityProfit > 0 ? 'text-emerald-400' : (commodityProfit < 0 ? 'text-rose-400' : 'text-slate-400');

    // Total Pajak yang dibayar
    let totalTaxPaid = 0;
    let anySuspended = false;
    if (this.state.taxes) {
      ['business', 'property', 'stocks'].forEach(sec => {
        const t = this.state.taxes[sec];
        if (t) {
          totalTaxPaid += (t.totalPaidLifetime || 0) + (t.totalAutoPaidLifetime || 0);
          if (t.suspended) anySuspended = true;
        }
      });
    }

    const totalPlayHours = Math.max(0, this.state.gameHours || 0);
    const playDays = Math.floor(totalPlayHours / 24);
    const playHours = Math.floor(totalPlayHours % 24);
    const playMins = Math.floor((totalPlayHours * 60) % 60);
    const leadTimeText = playDays > 0 
      ? `${playDays}h ${playHours}j ${playMins}m` 
      : (playHours > 0 ? `${playHours} Jam ${playMins} Menit` : `${playMins} Menit`);

    const statsContainer = document.getElementById('stats-summary-card');
    if (statsContainer) {
      statsContainer.innerHTML = `
        <div class="space-y-3 text-xs">
          
          <!-- 1. KARTU PROFIL UTAMA -->
          <div class="glass-panel p-4 rounded-2xl border border-slate-800 space-y-3 shadow-md">
            <div class="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <span class="text-slate-400 block text-[11px]">Gelar Konglomerat</span>
                <span class="text-base font-black text-white flex items-center gap-1.5 mt-0.5">${rank.badge} ${rank.title}</span>
              </div>
              <div class="text-right">
                <span class="text-slate-400 block text-[11px]">Waktu Memimpin</span>
                <span class="text-xs font-bold text-slate-300 font-mono">${leadTimeText}</span>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2 text-xs">
              <div class="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800/80">
                <span class="text-slate-400 block text-[11px]">Total Kekayaan Bersih:</span>
                <span class="font-extrabold text-emerald-400 text-sm">${this.formatCompact(nw)}</span>
              </div>
              <div class="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800/80">
                <span class="text-slate-400 block text-[11px]">Kas Tunai Likuid:</span>
                <span class="font-bold text-white text-sm">${this.formatCompact(this.state.cash)}</span>
              </div>
            </div>
          </div>

          <!-- 2. KARTU RINCIAN TERPISAH: SUMBER PENDAPATAN & KEUNTUNGAN -->
          <div class="glass-panel p-4 rounded-2xl border border-slate-800 space-y-3 shadow-md">
            <div class="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 class="text-xs uppercase tracking-wider font-extrabold text-slate-300 flex items-center gap-1.5">
                <span>💰</span> Rincian Keuntungan & Pendapatan
              </h3>
              <span class="text-[10px] text-slate-400 font-semibold">Sepanjang Masa</span>
            </div>

            <div class="space-y-2">
              <!-- A. Pendapatan dari Bisnis -->
              <div class="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 flex items-center justify-between">
                <div class="flex items-center gap-2.5">
                  <div class="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-base">
                    🏢
                  </div>
                  <div>
                    <div class="font-bold text-slate-200">Pendapatan dari Bisnis</div>
                    <div class="text-[10px] text-slate-400 flex items-center gap-1">
                      <span>Arus Kas:</span>
                      <span class="${bizHourly > 0 ? 'text-emerald-400 font-semibold' : 'text-slate-500'}">+${this.formatCompact(bizHourly)}/jam</span>
                    </div>
                  </div>
                </div>
                <div class="text-right">
                  <div class="font-extrabold text-emerald-400">${this.formatMoney(stats.businessEarnings || 0)}</div>
                  <span class="text-[10px] text-slate-500">${(this.state.businesses || []).length} unit usaha</span>
                </div>
              </div>

              <!-- B. Pendapatan dari Sewa Properti -->
              <div class="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 flex items-center justify-between">
                <div class="flex items-center gap-2.5">
                  <div class="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-base">
                    🏠
                  </div>
                  <div>
                    <div class="font-bold text-slate-200">Pendapatan Sewa Properti</div>
                    <div class="text-[10px] text-slate-400 flex items-center gap-1">
                      <span>Arus Kas:</span>
                      <span class="${propHourly > 0 ? 'text-blue-400 font-semibold' : 'text-slate-500'}">+${this.formatCompact(propHourly)}/jam</span>
                    </div>
                  </div>
                </div>
                <div class="text-right">
                  <div class="font-extrabold text-blue-400">${this.formatMoney(stats.rentalEarnings || 0)}</div>
                  <span class="text-[10px] text-slate-500">Real estate sewa</span>
                </div>
              </div>

              <!-- C. Pendapatan Dividen Saham -->
              <div class="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 flex items-center justify-between">
                <div class="flex items-center gap-2.5">
                  <div class="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-base">
                    📊
                  </div>
                  <div>
                    <div class="font-bold text-slate-200">Pendapatan Dividen Saham</div>
                    <div class="text-[10px] text-slate-400 flex items-center gap-1">
                      <span>Arus Kas:</span>
                      <span class="${stocksHourly > 0 ? 'text-teal-400 font-semibold' : 'text-slate-500'}">+${this.formatCompact(stocksHourly)}/jam</span>
                    </div>
                  </div>
                </div>
                <div class="text-right">
                  <div class="font-extrabold text-teal-400">${this.formatMoney(stats.dividendsEarned || 0)}</div>
                  <span class="text-[10px] text-slate-500">Bagi hasil emiten</span>
                </div>
              </div>

              <!-- D. Keuntungan Trading Saham (Capital Gain) -->
              <div class="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 flex items-center justify-between">
                <div class="flex items-center gap-2.5">
                  <div class="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-base">
                    📈
                  </div>
                  <div>
                    <div class="font-bold text-slate-200">Keuntungan Trading Saham</div>
                    <div class="text-[10px] text-slate-400">Capital Gain Realized</div>
                  </div>
                </div>
                <div class="text-right">
                  <div class="font-extrabold ${stockProfitClass}">${this.formatMoney(stockProfit)}</div>
                  <span class="text-[10px] text-slate-500">Jual-beli bursa saham</span>
                </div>
              </div>

              <!-- E. Keuntungan Trading Kripto (Capital Gain) -->
              <div class="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 flex items-center justify-between">
                <div class="flex items-center gap-2.5">
                  <div class="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-base">
                    🪙
                  </div>
                  <div>
                    <div class="font-bold text-slate-200">Keuntungan Trading Kripto</div>
                    <div class="text-[10px] text-slate-400">Capital Gain Realized</div>
                  </div>
                </div>
                <div class="text-right">
                  <div class="font-extrabold ${cryptoProfitClass}">${this.formatMoney(cryptoProfit)}</div>
                  <span class="text-[10px] text-slate-500">Jual-beli pasar kripto</span>
                </div>
              </div>

              <!-- F. Keuntungan Trading Komoditas (Long / Short) -->
              <div class="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 flex items-center justify-between">
                <div class="flex items-center gap-2.5">
                  <div class="w-8 h-8 rounded-lg bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center text-base">
                    🛢️
                  </div>
                  <div>
                    <div class="font-bold text-slate-200">Keuntungan Trading Komoditas</div>
                    <div class="text-[10px] text-slate-400">Kontrak Derivatif Long/Short</div>
                  </div>
                </div>
                <div class="text-right">
                  <div class="font-extrabold ${commodityProfitClass}">${this.formatMoney(commodityProfit)}</div>
                  <span class="text-[10px] text-slate-500">Bursa Komoditas Berjangka</span>
                </div>
              </div>
            </div>

            <!-- Total Penghasilan Bersih Sepanjang Masa -->
            <div class="pt-3 border-t border-slate-800 flex justify-between items-center text-xs">
              <span class="text-slate-400">Total Penghasilan Sepanjang Masa:</span>
              <span class="font-black text-amber-300 text-sm">${this.formatMoney(this.state.totalEarnedLifetime)}</span>
            </div>
          </div>

          <!-- 3. KARTU KEPATUHAN PAJAK (DJP) -->
          <div class="glass-panel p-3.5 rounded-2xl border border-slate-800 space-y-2 shadow-md">
            <div class="flex items-center justify-between">
              <span class="text-slate-400 text-[11px]">Total Pajak Disetor ke Negara:</span>
              <span class="font-bold text-slate-200">${this.formatMoney(totalTaxPaid)}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-400 text-[11px]">Status Kepatuhan Pajak:</span>
              <span class="font-bold ${anySuspended ? 'text-rose-400' : 'text-emerald-400'}">
                ${anySuspended ? '🚨 Ada Sanksi Suspensi' : '✅ Tertib Bebas Sanksi'}
              </span>
            </div>
          </div>

        </div>
      `;
    }
  }
});

// --- END js/modules/ui.js ---

// --- BEGIN js/app.js ---
// Business Empire: RichMan - Application Entry Point

// Global Engine Instance
window.game = new GameEngine();

// Auto-initialize when DOM is ready
window.addEventListener('DOMContentLoaded', () => {
  window.game.init();
});

// --- END js/app.js ---