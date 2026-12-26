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
