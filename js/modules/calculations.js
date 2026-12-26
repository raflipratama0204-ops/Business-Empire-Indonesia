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
