/**
 * POKÉDEX FIRERED - TODOS OS MÓDULOS EM UM ARQUIVO
 * Pokémon 1-386 - Aplicação Completa
 */

// =========================================
// MÓDULO DE CACHE
// =========================================

const PokemonCache = (function () {
  "use strict";

  const CACHE_KEY = "pokedex_firered_cache_v3";
  const CACHE_VERSION = "3.0";
  const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 horas

  /**
   * Obtém cache
   */
  function getCache() {
    try {
      const cacheData = localStorage.getItem(CACHE_KEY);
      if (!cacheData) return null;

      const parsed = JSON.parse(cacheData);

      // Verifica versão e expiração
      if (parsed.version !== CACHE_VERSION || Date.now() > parsed.expiry) {
        clearCache();
        return null;
      }

      return parsed.data;
    } catch (error) {
      console.error("Erro ao ler cache:", error);
      clearCache();
      return null;
    }
  }

  /**
   * Salva cache
   */
  function setCache(data) {
    try {
      const cacheData = {
        version: CACHE_VERSION,
        data: data,
        expiry: Date.now() + CACHE_TTL,
        timestamp: Date.now(),
      };
      localStorage.setItem(CACHE_KEY, JSON.stringify(cacheData));
      return true;
    } catch (error) {
      console.error("Erro ao salvar cache:", error);
      return false;
    }
  }

  /**
   * Limpa cache
   */
  function clearCache() {
    try {
      localStorage.removeItem(CACHE_KEY);
      return true;
    } catch (error) {
      console.error("Erro ao limpar cache:", error);
      return false;
    }
  }

  /**
   * Obtém Pokémon do cache
   */
  function getPokemonFromCache(identifier) {
    const cache = getCache();
    if (!cache) return null;

    // Tenta por ID
    if (cache[identifier]) {
      return cache[identifier];
    }

    // Tenta por nome ou número
    const searchStr = String(identifier).toLowerCase();
    return (
      Object.values(cache).find(
        (pokemon) =>
          pokemon.name.toLowerCase() === searchStr ||
          pokemon.number.toLowerCase() === searchStr ||
          String(pokemon.id) === searchStr
      ) || null
    );
  }

  /**
   * Atualiza Pokémon no cache
   */
  function updatePokemonInCache(pokemonData) {
    let cache = getCache() || {};
    cache[pokemonData.id] = pokemonData;
    return setCache(cache);
  }

  /**
   * Obtém todos os Pokémon do cache
   */
  function getAllPokemonFromCache() {
    const cache = getCache();
    if (!cache) return [];

    return Object.values(cache)
      .sort((a, b) => a.id - b.id)
      .filter((pokemon) => pokemon.id >= 1 && pokemon.id <= 386);
  }

  /**
   * Verifica se cache é válido
   */
  function isCacheValid() {
    const cache = getCache();
    return cache && Object.keys(cache).length >= 100; // Pelo menos 100 Pokémon
  }

  /**
   * Verifica se Pokémon está no cache
   */
  function hasPokemonInCache(pokemonId) {
    const cache = getCache();
    return cache ? Object.prototype.hasOwnProperty.call(cache, pokemonId)
  : false;
  }

  return {
    getCache,
    setCache,
    clearCache,
    getPokemonFromCache,
    updatePokemonInCache,
    getAllPokemonFromCache,
    isCacheValid,
    hasPokemonInCache,
  };
})();

// =========================================
// MÓDULO DE API (SIMPLIFICADO)
// =========================================

const PokemonAPI = (function () {
  "use strict";

  const BASE_URL = "https://pokeapi.co/api/v2";
  const TOTAL_POKEMON = 386;

  /**
   * Faz requisição com tratamento de erro
   */
  async function makeRequest(url) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error(`Erro na requisição: ${url}`, error);
      throw error;
    }
  }

  /**
   * Carrega dados de um Pokémon
   */
  async function loadPokemonData(id) {
    try {
      const [pokemonData, speciesData] = await Promise.all([
        makeRequest(`${BASE_URL}/pokemon/${id}`),
        makeRequest(`${BASE_URL}/pokemon-species/${id}`),
      ]);

      // Processa dados
      const description =
        speciesData.flavor_text_entries
          ?.find((entry) => entry.language.name === "en")
          ?.flavor_text.replace(/\f/g, " ") || "No description available.";

      const types = pokemonData.types.map((type) => ({
        name: type.type.name,
        icon: getTypeIcon(type.type.name),
        color: getTypeColor(type.type.name),
      }));

      const stats = pokemonData.stats.map((stat) => ({
        name: stat.stat.name,
        value: stat.base_stat,
        max: getStatMax(stat.stat.name),
      }));

      const abilities = pokemonData.abilities.map((ability) => ({
        name: ability.ability.name.replace(/-/g, " "),
        isHidden: ability.is_hidden,
      }));

      // Gera código de cheat
      const cheatCode = `82005274 ${id
        .toString(16)
        .toUpperCase()
        .padStart(4, "0")}`;

      return {
        id: pokemonData.id,
        name: formatName(pokemonData.name),
        number: `#${String(pokemonData.id).padStart(3, "0")}`,
        types: types,
        image:
          pokemonData.sprites.other["official-artwork"].front_default ||
          pokemonData.sprites.front_default,
        stats: stats,
        abilities: abilities,
        height: pokemonData.height / 10,
        weight: pokemonData.weight / 10,
        description: description,
        weaknesses: calculateWeaknesses(pokemonData.types),
        evolutionChain: await getEvolutionChain(id),
        cheatCode: cheatCode,
        baseExperience: pokemonData.base_experience || 0,
      };
    } catch (error) {
      console.error(`Erro ao carregar Pokémon ${id}:`, error);
      return createFallbackPokemon(id);
    }
  }

  /**
   * Obtém cadeia de evolução (simplificado)
   */
  async function getEvolutionChain(pokemonId) {
    try {
      const speciesData = await makeRequest(
        `${BASE_URL}/pokemon-species/${pokemonId}`
      );
      if (!speciesData.evolution_chain?.url) return [];

      const evolutionData = await makeRequest(speciesData.evolution_chain.url);
      return parseEvolutionChain(evolutionData.chain);
    } catch (error) {
      console.error(`Erro na cadeia de evolução para ${pokemonId}:`, error);
      return [];
    }
  }

  /**
   * Analisa cadeia de evolução
   */
  function parseEvolutionChain(chain, stage = 0) {
    const stages = [];

    function traverse(currentChain, currentStage) {
      const pokemonId = parseInt(
        currentChain.species.url.split("/").slice(-2, -1)[0]
      );

      stages.push({
        id: pokemonId,
        name: formatName(currentChain.species.name),
        stage: currentStage,
        image: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemonId}.png`,
      });

      if (currentChain.evolves_to.length > 0) {
        currentChain.evolves_to.forEach((next) => {
          traverse(next, currentStage + 1);
        });
      }
    }

    traverse(chain, stage);
    return stages.sort((a, b) => a.stage - b.stage);
  }

  /**
   * Calcula fraquezas
   */
  function calculateWeaknesses(types) {
    const typeEffectiveness = {
      normal: ["fighting"],
      fire: ["water", "ground", "rock"],
      water: ["electric", "grass"],
      grass: ["fire", "ice", "poison", "flying", "bug"],
      electric: ["ground"],
      ice: ["fire", "fighting", "rock", "steel"],
      fighting: ["flying", "psychic", "fairy"],
      poison: ["ground", "psychic"],
      ground: ["water", "grass", "ice"],
      flying: ["electric", "ice", "rock"],
      psychic: ["bug", "ghost", "dark"],
      bug: ["fire", "flying", "rock"],
      rock: ["water", "grass", "fighting", "ground", "steel"],
      ghost: ["ghost", "dark"],
      dragon: ["ice", "dragon", "fairy"],
      dark: ["fighting", "bug", "fairy"],
      steel: ["fire", "fighting", "ground"],
      fairy: ["poison", "steel"],
    };

    const weaknesses = new Set();
    types.forEach((type) => {
      const typeWeaknesses = typeEffectiveness[type.type.name] || [];
      typeWeaknesses.forEach((weakness) => weaknesses.add(weakness));
    });

    return Array.from(weaknesses).map((type) => ({
      name: type,
      icon: getTypeIcon(type),
      color: getTypeColor(type),
    }));
  }

  /**
   * Formata nome
   */
  function formatName(name) {
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  /**
   * Obtém ícone do tipo
   */
  function getTypeIcon(typeName) {
    const iconMap = {
      normal: "fas fa-circle",
      fire: "fas fa-fire",
      water: "fas fa-tint",
      grass: "fas fa-leaf",
      electric: "fas fa-bolt",
      ice: "fas fa-snowflake",
      fighting: "fas fa-fist-raised",
      poison: "fas fa-skull-crossbones",
      ground: "fas fa-mountain",
      flying: "fas fa-dove",
      psychic: "fas fa-brain",
      bug: "fas fa-bug",
      rock: "fas fa-gem",
      ghost: "fas fa-ghost",
      dragon: "fas fa-dragon",
      dark: "fas fa-moon",
      steel: "fas fa-cog",
      fairy: "fas fa-star",
    };
    return iconMap[typeName] || "fas fa-question-circle";
  }

  /**
   * Obtém cor do tipo
   */
  function getTypeColor(typeName) {
    return (
      {
        normal: "#a8a878",
        fire: "#f08030",
        water: "#6890f0",
        grass: "#78c850",
        electric: "#f8d030",
        ice: "#98d8d8",
        fighting: "#c03028",
        poison: "#a040a0",
        ground: "#e0c068",
        flying: "#a890f0",
        psychic: "#f85888",
        bug: "#a8b820",
        rock: "#b8a038",
        ghost: "#705898",
        dragon: "#7038f8",
        dark: "#705848",
        steel: "#b8b8d0",
        fairy: "#ee99ac",
      }[typeName] || "#777777"
    );
  }

  /**
   * Obtém máximo da estatística
   */
  function getStatMax(statName) {
    const maxStats = {
      hp: 255,
      attack: 190,
      defense: 230,
      "special-attack": 194,
      "special-defense": 230,
      speed: 180,
    };
    return maxStats[statName] || 255;
  }

  /**
   * Cria Pokémon de fallback
   */
  function createFallbackPokemon(id) {
    return {
      id: id,
      name: `Pokémon ${id}`,
      number: `#${String(id).padStart(3, "0")}`,
      types: [
        { name: "unknown", icon: "fas fa-question-circle", color: "#777777" },
      ],
      image: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`,
      stats: [
        { name: "hp", value: 50, max: 255 },
        { name: "attack", value: 50, max: 190 },
        { name: "defense", value: 50, max: 230 },
        { name: "special-attack", value: 50, max: 194 },
        { name: "special-defense", value: 50, max: 230 },
        { name: "speed", value: 50, max: 180 },
      ],
      abilities: [{ name: "Unknown", isHidden: false }],
      height: 1.0,
      weight: 10.0,
      description: "Dados temporariamente indisponíveis.",
      weaknesses: [],
      evolutionChain: [],
      cheatCode: `82005274 ${id.toString(16).toUpperCase().padStart(4, "0")}`,
      baseExperience: 0,
      isFallback: true,
    };
  }

  /**
   * Carrega Pokémon em lote
   */
  async function loadPokemonBatch(startId, endId) {
    const promises = [];
    for (let id = startId; id <= endId; id++) {
      promises.push(loadPokemonData(id));
    }
    return await Promise.all(promises);
  }

  /**
   * Carrega todos os Pokémon
   */
  async function loadAllPokemon() {
    console.log("Carregando todos os Pokémon...");

    const batches = [];
    const batchSize = 20;

    for (let i = 1; i <= TOTAL_POKEMON; i += batchSize) {
      const end = Math.min(i + batchSize - 1, TOTAL_POKEMON);
      batches.push({ start: i, end: end });
    }

    const allPokemon = [];
    let loaded = 0;

    for (const batch of batches) {
      try {
        const batchResults = await loadPokemonBatch(batch.start, batch.end);
        batchResults.forEach((pokemon) => {
          if (pokemon) {
            allPokemon.push(pokemon);
            PokemonCache.updatePokemonInCache(pokemon);
          }
        });

        loaded += batchResults.length;
        updateProgress(loaded);

        // Pequena pausa para não sobrecarregar
        await new Promise((resolve) => setTimeout(resolve, 100));
      } catch (error) {
        console.error(`Erro no lote ${batch.start}-${batch.end}:`, error);
      }
    }

    return allPokemon.sort((a, b) => a.id - b.id);
  }

  /**
   * Atualiza progresso
   */
  function updateProgress(loaded) {
    const progress = Math.round((loaded / TOTAL_POKEMON) * 100);

    const progressFill = document.getElementById("progressFill");
    const progressText = document.getElementById("progressText");
    const loadingProgress = document.getElementById("loadingProgress");

    if (progressFill) progressFill.style.width = `${progress}%`;
    if (progressText) progressText.textContent = `${progress}%`;
    if (loadingProgress) loadingProgress.style.display = "flex";

    const statusMessage = document.getElementById("statusMessage");
    if (statusMessage) {
      statusMessage.textContent = `Carregando... ${loaded}/${TOTAL_POKEMON}`;
    }
  }

  /**
   * Busca Pokémon
   */
  async function searchPokemon(query) {
    try {
      // Tenta como número
      const asNumber = parseInt(query);
      if (!isNaN(asNumber) && asNumber >= 1 && asNumber <= 386) {
        return await loadPokemonData(asNumber);
      }

      // Tenta como nome (simplificado)
      const allCached = PokemonCache.getAllPokemonFromCache();
      const found = allCached.find((p) =>
        p.name.toLowerCase().includes(query.toLowerCase())
      );

      if (found) return found;

      // Se não encontrar, carrega da API
      const response = await makeRequest(
        `${BASE_URL}/pokemon/${query.toLowerCase()}`
      );
      return await loadPokemonData(response.id);
    } catch (error) {
      console.error(`Erro na busca por "${query}":`, error);
      throw new Error("Pokémon não encontrado");
    }
  }

  /**
   * Verifica status online
   */
  async function checkOnlineStatus() {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);

      const response = await fetch(`${BASE_URL}/pokemon/1`, {
        method: "HEAD",
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      return response.ok;
    } catch {
      return false;
      
    }
  }

  return {
    loadAllPokemon,
    searchPokemon,
    checkOnlineStatus,
    loadPokemonData,
    TOTAL_POKEMON,
  };
})();

// =========================================
// MÓDULO DE BUSCA
// =========================================

const PokemonSearch = (function () {
  "use strict";

  let searchTimeout;
  const DEBOUNCE_DELAY = 300;

  /**
   * Inicializa busca
   */
  function init() {
    const searchInput = document.getElementById("searchInput");
    const clearSearchBtn = document.getElementById("clearSearch");

    if (!searchInput || !clearSearchBtn) return;

    searchInput.addEventListener("input", handleSearchInput);
    clearSearchBtn.addEventListener("click", clearSearch);
    document.addEventListener("click", handleClickOutside);
    searchInput.addEventListener("keydown", handleKeyDown);

    updateClearButton();
  }

  /**
   * Manipula input de busca
   */
  function handleSearchInput(e) {
    const query = e.target.value.trim();
    updateClearButton(query);

    clearTimeout(searchTimeout);

    if (query.length === 0) {
      clearSearch();
      window.dispatchEvent(new CustomEvent("searchCleared"));
      return;
    }

    searchTimeout = setTimeout(() => {
      performSearch(query);
    }, DEBOUNCE_DELAY);
  }

  /**
   * Executa busca
   */
  async function performSearch(query) {
    if (query.length < 2) {
      hideResults();
      return;
    }

    showLoading();

    try {
      const results = await searchPokemon(query);
      displayResults(results, query);
    } catch {
      displayError();
    }
  }

  /**
   * Busca Pokémon
   */
  async function searchPokemon(query) {
    const lowerQuery = query.toLowerCase();
    const cached = PokemonCache.getAllPokemonFromCache();

    // Busca no cache
    const cachedResults = cached.filter(
      (pokemon) =>
        pokemon.name.toLowerCase().includes(lowerQuery) ||
        pokemon.number.toLowerCase().includes(lowerQuery) ||
        String(pokemon.id) === lowerQuery ||
        pokemon.types.some((type) =>
          type.name.toLowerCase().includes(lowerQuery)
        )
    );

    if (cachedResults.length >= 5) {
      return removeDuplicates(cachedResults).slice(0, 10);
    }

    // Tenta API
    try {
      const apiResult = await PokemonAPI.searchPokemon(query);
      let combinedResults = apiResult
        ? [apiResult, ...cachedResults]
        : cachedResults;
      return removeDuplicates(combinedResults).slice(0, 10);
    } catch {
      // Ignora erro da API
    }

    return removeDuplicates(cachedResults).slice(0, 10);
  }

  /**
   * Remove duplicados pelo id
   */
  function removeDuplicates(arr) {
    const seen = new Set();
    return arr.filter((pokemon) => {
      if (seen.has(pokemon.id)) return false;
      seen.add(pokemon.id);
      return true;
    });
  }

  /**
   * Exibe resultados
   */
  function displayResults(results, query) {
    const searchResults = document.getElementById("searchResults");
    if (!searchResults) return;

    searchResults.innerHTML = "";
    if (results.length === 0) {
      searchResults.innerHTML = `
                <div class="search-result-item no-results">
                    <i class="fas fa-search"></i>
                    <div>
                        <div class="search-result-name">Nenhum Pokémon encontrado</div>
                        <div class="search-result-number">"${escapeHTML(
                          query
                        )}"</div>
                    </div>
                </div>
            `;
    } else {
      const resultsHTML = results
        .map(
          (pokemon) => `
                <div class="search-result-item" data-id="${pokemon.id}">
                    <img src="${pokemon.image}" 
                         alt="${pokemon.name}" 
                         class="search-result-img"
                         onerror="this.onerror=null; this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDgiIGhlaWdodD0iNDgiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjQ4IiBoZWlnaHQ9IjQ4IiBmaWxsPSIjZWVlIi8+PHRleHQgeD0iMjQiIHk9IjI0IiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTIiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGRvbWluYW50LWJhc2VsaW5lPSJtaWRkbGUiIGZpbGw9IiM5OTkiPiMke3Bva2Vtb24uaWR9PC90ZXh0Pjwvc3ZnPg=='">
                    <div class="search-result-info">
                        <div class="search-result-name">${escapeHTML(
                          pokemon.name
                        )}</div>
                        <div class="search-result-number">${
                          pokemon.number
                        }</div>
                        <div class="search-result-types">
                            ${pokemon.types
                              .slice(0, 2)
                              .map(
                                (type) => `
                                <span class="type-badge type-${type.name}" style="font-size: 0.7rem;">
                                    <i class="${type.icon}"></i>
                                </span>
                            `
                              )
                              .join("")}
                        </div>
                    </div>
                </div>
            `
        )
        .join("");

      searchResults.innerHTML = resultsHTML;

      // Adiciona eventos
      searchResults.querySelectorAll(".search-result-item").forEach((item) => {
        item.addEventListener("click", () => {
          const pokemonId = parseInt(item.dataset.id);
          selectResult(pokemonId);
        });
      });
    }

    searchResults.classList.add("active");
  }

  /**
   * Exibe carregando
   */
  function showLoading() {
    const searchResults = document.getElementById("searchResults");
    if (!searchResults) return;

    searchResults.innerHTML += `
            <div class="search-result-item loading">
                <div class="spinner" style="width: 20px; height: 20px;"></div>
                <div>
                    <div class="search-result-name">Buscando...</div>
                    <div class="search-result-number">Carregando resultados</div>
                </div>
            </div>
        `;
    searchResults.classList.add("active");
  }

  /**
   * Exibe erro
   */
  function displayError() {
    const searchResults = document.getElementById("searchResults");
    if (!searchResults) return;

    searchResults.innerHTML = `
            <div class="search-result-item error">
                <i class="fas fa-exclamation-triangle"></i>
                <div>
                    <div class="search-result-name">Erro na busca</div>
                    <div class="search-result-number">Tente novamente</div>
                </div>
            </div>
        `;
    searchResults.classList.add("active");
  }

  /**
   * Seleciona resultado
   */
  function selectResult(pokemonId) {
    const searchInput = document.getElementById("searchInput");
    if (searchInput) {
      searchInput.value = "";
      updateClearButton("");
    }
    hideResults();

    window.dispatchEvent(
      new CustomEvent("pokemonSelected", {
        detail: { id: pokemonId },
      })
    );
  }

  /**
   * Navegação por teclado
   */
  function handleKeyDown(e) {
    const searchResults = document.getElementById("searchResults");
    if (!searchResults || !searchResults.classList.contains("active")) return;

    if (e.key === "Escape") {
      clearSearch();
    } else if (e.key === "Enter") {
      const query = e.target.value.trim();
      if (query) performSearch(query);
    }
  }

  /**
   * Manipula clique fora
   */
  function handleClickOutside(e) {
    const searchResults = document.getElementById("searchResults");
    const searchInput = document.getElementById("searchInput");

    if (
      searchResults &&
      searchInput &&
      !searchResults.contains(e.target) &&
      e.target !== searchInput
    ) {
      hideResults();
    }
  }

  /**
   * Atualiza botão de limpar
   */
  function updateClearButton(query = "") {
    const clearSearchBtn = document.getElementById("clearSearch");
    if (clearSearchBtn) {
      clearSearchBtn.style.display = query ? "flex" : "none";
    }
  }

  /**
   * Limpa busca
   */
  function clearSearch() {
    const searchInput = document.getElementById("searchInput");
    if (searchInput) {
      searchInput.value = "";
      searchInput.focus();
    }
    updateClearButton("");
    hideResults();

    window.dispatchEvent(new CustomEvent("searchCleared"));
  }

  /**
   * Oculta resultados
   */
  function hideResults() {
    const searchResults = document.getElementById("searchResults");
    if (searchResults) {
      searchResults.classList.remove("active");
      searchResults.innerHTML = "";
    }
  }

  /**
   * Escapa HTML
   */
  function escapeHTML(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  return {
    init,
    clearSearch,
  };
})();

// =========================================
// MÓDULO DE FAVORITOS
// =========================================

const PokemonFavorites = (function () {
  "use strict";

  const STORAGE_KEY = "pokemon_favorites_v3";
  let favorites = new Set();

  /**
   * Inicializa favoritos
   */
  function init() {
    loadFavorites();
    updateFavoritesCount();
    setupEventListeners();
  }

  /**
   * Carrega favoritos
   */
  function loadFavorites() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const ids = JSON.parse(saved);
        favorites = new Set(ids);
      }
    } catch (error) {
      console.error("Erro ao carregar favoritos:", error);
      favorites = new Set();
    }
  }

  /**
   * Salva favoritos
   */
  function saveFavorites() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(favorites)));
      return true;
    } catch (error) {
      console.error("Erro ao salvar favoritos:", error);
      return false;
    }
  }

  /**
   * Alterna favorito
   */
  function toggleFavorite(pokemonId, pokemonData = null) {
    if (favorites.has(pokemonId)) {
      removeFavorite(pokemonId);
    } else {
      addFavorite(pokemonId, pokemonData);
    }

    saveFavorites();
    updateFavoritesCount();
    updateFavoriteButtons();
    dispatchUpdateEvent();

    return favorites.has(pokemonId);
  }

  /**
   * Adiciona favorito
   */
  function addFavorite(pokemonId, pokemonData = null) {
    favorites.add(pokemonId);
    if (pokemonData) {
      // Poderia salvar dados do Pokémon, mas por simplicidade só o ID
    }
    showNotification("Pokémon adicionado aos favoritos!", "success");
  }

  /**
   * Remove favorito
   */
  function removeFavorite(pokemonId) {
    favorites.delete(pokemonId);
    showNotification("Pokémon removido dos favoritos", "info");
  }

  /**
   * Verifica se é favorito
   */
  function isFavorite(pokemonId) {
    return favorites.has(pokemonId);
  }

  /**
   * Obtém IDs dos favoritos
   */
  function getFavoriteIds() {
    return Array.from(favorites);
  }

  /**
   * Obtém favoritos
   */
  function getFavorites() {
    const allPokemon = PokemonCache.getAllPokemonFromCache();
    return allPokemon.filter((pokemon) => favorites.has(pokemon.id));
  }

  /**
   * Mostra view de favoritos
   */
  function showFavoritesView() {
    updateNavigation("favorites");
    const favoritesList = getFavorites();

    if (favoritesList.length === 0) {
      window.dispatchEvent(new CustomEvent("showNoFavorites"));
    } else {
      window.dispatchEvent(
        new CustomEvent("showFavorites", {
          detail: { favorites: favoritesList },
        })
      );
    }

    updateStatusMessage(`${favoritesList.length} Pokémon favoritados`);
    closeMobileMenu();
  }

  /**
   * Atualiza contador
   */
  function updateFavoritesCount() {
    const countElement = document.getElementById("favoritesCount");
    if (countElement) {
      countElement.textContent = favorites.size;
    }
  }

  /**
   * Atualiza botões de favorito
   */
  function updateFavoriteButtons() {
    document.querySelectorAll(".favorite-btn").forEach((button) => {
      const pokemonId = parseInt(button.dataset.id);
      if (pokemonId) {
        const isFavorited = isFavorite(pokemonId);
        button.classList.toggle("favorited", isFavorited);
        button.innerHTML = `<i class="${
          isFavorited ? "fas" : "far"
        } fa-star"></i>`;
        button.setAttribute(
          "aria-label",
          isFavorited ? "Remover dos favoritos" : "Adicionar aos favoritos"
        );

        const card = button.closest(".pokemon-card");
        if (card) {
          card.classList.toggle("favorite", isFavorited);
        }
      }
    });
  }

  /**
   * Configura event listeners
   */
  function setupEventListeners() {
    const favoritesToggle = document.getElementById("toggleFavoritesView");
    if (favoritesToggle) {
      favoritesToggle.addEventListener("click", showFavoritesView);
    }

    const navFavorites = document.getElementById("navFavorites");
    if (navFavorites) {
      navFavorites.addEventListener("click", function (e) {
        e.preventDefault();
        showFavoritesView();
      });
    }
  }

  /**
   * Atualiza navegação
   */
  function updateNavigation(activeFilter) {
    document.querySelectorAll(".nav-link").forEach((link) => {
      link.classList.remove("active");
    });

    const activeLink = document.querySelector(
      `[data-filter="${activeFilter}"]`
    );
    if (activeLink) {
      activeLink.classList.add("active");
    }
  }

  /**
   * Atualiza status
   */
  function updateStatusMessage(message) {
    const statusElement = document.getElementById("statusMessage");
    if (statusElement) {
      statusElement.textContent = message;
    }
  }

  /**
   * Fecha menu mobile
   */
  function closeMobileMenu() {
    const hamburgerBtn = document.querySelector(".hamburger-btn");
    const navMenu = document.querySelector(".nav-menu");

    if (hamburgerBtn && navMenu) {
      hamburgerBtn.setAttribute("aria-expanded", "false");
      navMenu.setAttribute("aria-hidden", "true");
    }
  }

  /**
   * Dispara evento de atualização
   */
  function dispatchUpdateEvent() {
    window.dispatchEvent(new CustomEvent("favoritesUpdated"));
  }

  return {
    init,
    toggleFavorite,
    isFavorite,
    getFavoriteIds,
    getFavorites,
    showFavoritesView,
    updateFavoriteButtons,
    updateFavoritesCount,
  };
})();

// =========================================
// MÓDULO DO MODAL
// =========================================

const PokemonModal = (function () {
  "use strict";

  const modal = document.getElementById("pokemonModal");
  const modalBody = document.getElementById("modalBody");
  const modalClose = document.getElementById("modalClose");

  let currentPokemon = null;
  let isOpen = false;

  /**
   * Inicializa modal
   */
  function init() {
    if (!modal || !modalClose || !modalBody) return;

    modalClose.addEventListener("click", closeModal);
    modal.addEventListener("click", function (e) {
      if (e.target === modal || e.target.classList.contains("modal-overlay")) {
        closeModal();
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen) {
        closeModal();
      }
    });

    modal
      .querySelector(".modal-content")
      .addEventListener("click", function (e) {
        e.stopPropagation();
      });
  }

  /**
   * Abre modal
   */
  function openModal(pokemonData) {
    if (!pokemonData) return;

    currentPokemon = pokemonData;
    isOpen = true;

    fillModalContent(pokemonData);

    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    setTimeout(() => {
      if (modalClose) modalClose.focus();
    }, 100);
  }

  /**
   * Fecha modal
   */
  function closeModal() {
    if (!isOpen) return;

    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    currentPokemon = null;
    isOpen = false;
  }

  /**
   * Preenche conteúdo do modal
   */
  function fillModalContent(pokemonData) {
    const content = generateModalContent(pokemonData);
    if (modalBody) {
      modalBody.innerHTML = content;
      addDynamicEventListeners(pokemonData);
    }
  }

  /**
   * Gera conteúdo do modal
   */
  function generateModalContent(pokemonData) {
    const typesHTML = pokemonData.types
      .map(
        (type) => `
            <span class="type-badge type-${type.name}" style="background: ${
          type.color || "#777"
        }">
                <i class="${type.icon}"></i> ${type.name.toUpperCase()}
            </span>
        `
      )
      .join("");

    const statsHTML = pokemonData.stats
      ? pokemonData.stats
          .map(
            (stat) => `
            <div class="stat-item">
                <div class="stat-name">${formatStatName(stat.name)}</div>
                <div class="stat-value">${stat.value}</div>
                <div class="stat-bar">
                    <div class="stat-bar-fill" 
                         style="width: ${
                           (stat.value / (stat.max || 255)) * 100
                         }%">
                    </div>
                </div>
            </div>
        `
          )
          .join("")
      : "";

    const abilitiesHTML = pokemonData.abilities
      ? pokemonData.abilities
          .map(
            (ability) => `
            <span class="ability-badge">
                ${ability.name}
                ${
                  ability.isHidden
                    ? '<span class="ability-hidden">(Oculta)</span>'
                    : ""
                }
            </span>
        `
          )
          .join("")
      : "";

    const evolutionHTML =
      pokemonData.evolutionChain && pokemonData.evolutionChain.length > 0
        ? generateEvolutionHTML(pokemonData.evolutionChain, pokemonData.id)
        : '<p class="no-evolution">Este Pokémon não evolui.</p>';

    return `
            <div class="modal-header">
                <div class="modal-image-container">
                    <img src="${pokemonData.image}" 
                         alt="${pokemonData.name}" 
                         class="modal-image"
                         onerror="this.onerror=null; this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgZmlsbD0iI2VlZSIvPjx0ZXh0IHg9IjEwMCIgeT0iMTAwIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTQiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGRvbWluYW50LWJhc2VsaW5lPSJtaWRkbGUiIGZpbGw9IiM5OTkiPiMke3Bva2Vtb24uaWR9PC90ZXh0Pjwvc3ZnPg=='">
                </div>
                
                <div class="modal-title">
                    <h2 class="modal-name" id="modalTitle">${escapeHTML(
                      pokemonData.name
                    )}</h2>
                    <div class="modal-number">${pokemonData.number}</div>
                    <div class="modal-types">${typesHTML}</div>
                    
                    <div class="modal-cheat">
                        <div class="cheat-label">Código GameShark:</div>
                        <div class="cheat-code">
                            <span class="cheat-value">${
                              pokemonData.cheatCode
                            }</span>
                            <button class="copy-cheat-btn" data-cheat="${
                              pokemonData.cheatCode
                            }">
                                <i class="fas fa-copy"></i> Copiar
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="modal-sections">
                <div class="modal-section">
                    <h3 class="modal-section-title">
                        <i class="fas fa-align-left"></i> Descrição
                    </h3>
                    <p class="modal-description">${escapeHTML(
                      pokemonData.description || "Descrição não disponível."
                    )}</p>
                </div>
                
                ${
                  statsHTML
                    ? `
                <div class="modal-section">
                    <h3 class="modal-section-title">
                        <i class="fas fa-chart-bar"></i> Estatísticas
                    </h3>
                    <div class="stats-container">${statsHTML}</div>
                </div>
                `
                    : ""
                }
                
                <div class="modal-section">
                    <h3 class="modal-section-title">
                        <i class="fas fa-info-circle"></i> Informações
                    </h3>
                    <div class="info-grid">
                        <div class="info-item">
                            <span class="info-label">Altura:</span>
                            <span class="info-value">${(
                              pokemonData.height || 0
                            ).toFixed(1)} m</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">Peso:</span>
                            <span class="info-value">${(
                              pokemonData.weight || 0
                            ).toFixed(1)} kg</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">Experiência Base:</span>
                            <span class="info-value">${
                              pokemonData.baseExperience || 0
                            }</span>
                        </div>
                    </div>
                </div>
                
                ${
                  abilitiesHTML
                    ? `
                <div class="modal-section">
                    <h3 class="modal-section-title">
                        <i class="fas fa-bolt"></i> Habilidades
                    </h3>
                    <div class="abilities-list">${abilitiesHTML}</div>
                </div>
                `
                    : ""
                }
                
                <div class="modal-section">
                    <h3 class="modal-section-title">
                        <i class="fas fa-code-branch"></i> Evoluções
                    </h3>
                    ${evolutionHTML}
                </div>
            </div>
        `;
  }

  /**
   * Gera HTML da evolução
   */
  function generateEvolutionHTML(evolutionChain, currentId) {
    // Agrupa por estágio
    const stages = {};
    evolutionChain.forEach((pokemon) => {
      if (!stages[pokemon.stage]) {
        stages[pokemon.stage] = [];
      }
      stages[pokemon.stage].push(pokemon);
    });

    const stageKeys = Object.keys(stages).sort((a, b) => a - b);

    let html = '<div class="evolution-chain">';

    stageKeys.forEach((stage, index) => {
      if (index > 0) {
        html += `
                    <div class="evolution-arrow">
                        <i class="fas fa-long-arrow-alt-right"></i>
                    </div>
                `;
      }

      html += '<div class="evolution-stage">';
      stages[stage].forEach((pokemon) => {
        const isCurrent = pokemon.id === currentId;
        html += `
                    <div class="evolution-pokemon ${
                      isCurrent ? "current" : ""
                    }">
                        <img src="${pokemon.image}" 
                             alt="${pokemon.name}" 
                             class="evolution-image"
                             data-id="${pokemon.id}"
                             onerror="this.onerror=null; this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgZmlsbD0iI2VlZSIvPjx0ZXh0IHg9IjUwIiB5PSI1MCIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjEwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBkb21pbmFudC1iYXNlbGluZT0ibWlkZGxlIiBmaWxsPSIjOTk5Ij4jJHtwb2tlbW9uLmlkfTwvdGV4dD48L3N2Zz4='">
                        <div class="evolution-name">${escapeHTML(
                          pokemon.name
                        )}</div>
                        <div class="evolution-number">#${String(
                          pokemon.id
                        ).padStart(3, "0")}</div>
                    </div>
                `;
      });
      html += "</div>";
    });

    html += "</div>";
    return html;
  }

  /**
   * Adiciona event listeners dinâmicos
   */
  function addDynamicEventListeners(pokemonData) {
    // Botões de copiar cheat
    modalBody.querySelectorAll(".copy-cheat-btn").forEach((button) => {
      button.addEventListener("click", function (e) {
        e.stopPropagation();
        const cheatCode = this.dataset.cheat;
        copyCheatCode(cheatCode, this);
      });
    });

    // Imagens de evolução
    modalBody.querySelectorAll(".evolution-image").forEach((img) => {
      img.addEventListener("click", function () {
        const pokemonId = parseInt(this.dataset.id);
        if (pokemonId && pokemonId !== pokemonData.id) {
          openEvolutionPokemon(pokemonId);
        }
      });
    });
  }

  /**
   * Abre Pokémon da evolução
   */
  async function openEvolutionPokemon(pokemonId) {
    try {
      // Mostra loading
      if (modalBody) {
        modalBody.innerHTML = `
                    <div class="loading-indicator">
                        <div class="spinner"></div>
                        <p>Carregando Pokémon...</p>
                    </div>
                `;
      }

      // Tenta cache primeiro
      let pokemonData = PokemonCache.getPokemonFromCache(pokemonId);

      if (!pokemonData) {
        // Carrega da API
        pokemonData = await PokemonAPI.loadPokemonData(pokemonId);
      }

      // Abre modal
      openModal(pokemonData);
    } catch (error) {
      console.error("Erro ao carregar evolução:", error);
      showNotification("Erro ao carregar Pokémon", "error");
      // Volta para Pokémon atual
      if (currentPokemon) {
        openModal(currentPokemon);
      }
    }
  }

  /**
   * Copia código de cheat
   */
  async function copyCheatCode(cheatCode, button) {
    try {
      await navigator.clipboard.writeText(cheatCode);

      const originalHTML = button.innerHTML;
      button.innerHTML = '<i class="fas fa-check"></i> Copiado!';
      button.classList.add("copied");

      showNotification("Código copiado!", "success");

      setTimeout(() => {
        button.innerHTML = originalHTML;
        button.classList.remove("copied");
      }, 2000);
    } catch {
      showNotification("Erro ao copiar código", "error");
    }
  }

  /**
   * Formata nome da estatística
   */
  function formatStatName(statName) {
    const names = {
      hp: "HP",
      attack: "Ataque",
      defense: "Defesa",
      "special-attack": "Ataque Especial",
      "special-defense": "Defesa Especial",
      speed: "Velocidade",
    };
    return names[statName] || statName.replace("-", " ");
  }

  return {
    init,
    openModal,
    closeModal,
    isOpen: () => isOpen,
  };
})();

// =========================================
// FUNÇÕES UTILITÁRIAS GLOBAIS
// =========================================

/**
 * Mostra notificação
 */
function showNotification(message, type = "info") {
  const notification = document.getElementById("notification");
  if (!notification) {
    console.log(`[${type}] ${message}`);
    return;
  }

  const messageElement = notification.querySelector(".notification-message");
  if (!messageElement) return;

  // Define cor
  const colors = {
    success: "#4caf50",
    error: "#f44336",
    info: "#2196f3",
    warning: "#ff9800",
  };

  notification.style.borderLeftColor = colors[type] || colors.info;
  messageElement.textContent = message;

  // Mostra
  notification.classList.add("show");

  // Remove após 3s
  setTimeout(() => {
    notification.classList.remove("show");
  }, 3000);

  // Fecha ao clicar
  notification.querySelector(".notification-close").onclick = () => {
    notification.classList.remove("show");
  };
}

/**
 * Escapa HTML
 */
function escapeHTML(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Copia para clipboard
 */
async function copyToClipboard(text, button) {
  try {
    await navigator.clipboard.writeText(text);

    const originalHTML = button.innerHTML;
    button.innerHTML = '<i class="fas fa-check"></i> Copiado!';
    button.classList.add("copied");

    showNotification("Copiado para a área de transferência!", "success");

    setTimeout(() => {
      button.innerHTML = originalHTML;
      button.classList.remove("copied");
    }, 2000);
  } catch {
    showNotification("Erro ao copiar", "error");
  }
}

// =========================================
// APLICAÇÃO PRINCIPAL
// =========================================

// Estado da aplicação
const AppState = {
  allPokemon: [],
  filteredPokemon: [],
  currentView: "grid",
  isShowingFavorites: false,
  currentFilter: "all",
  isLoading: true,
  theme: localStorage.getItem("theme") || "light",
  offlineMode: false,
};

/**
 * Inicializa a aplicação
 */
async function initApp() {
  console.log("🚀 Inicializando Pokédex FireRed...");

  try {
    // Configura tema
    setTheme(AppState.theme);

    // Inicializa módulos
    PokemonSearch.init();
    PokemonFavorites.init();
    PokemonModal.init();

    // Configura eventos
    setupEventListeners();

    // Cria skeleton loaders
    createSkeletonLoaders();

    // Verifica conexão
    await checkConnection();

    // Carrega Pokémon
    await loadPokemon();

    console.log("✅ Aplicação inicializada");
  } catch (error) {
    console.error("❌ Erro na inicialização:", error);
    showError("Erro ao inicializar a aplicação");
  }
}

/**
 * Configura eventos
 */
function setupEventListeners() {
  // Toggle tema
  const themeToggle = document.getElementById("toggleTheme");
  if (themeToggle) {
    themeToggle.addEventListener("click", toggleTheme);
  }

  // Toggle visualização
  const viewGrid = document.getElementById("viewGrid");
  const viewList = document.getElementById("viewList");

  if (viewGrid) viewGrid.addEventListener("click", () => setViewMode("grid"));
  if (viewList) viewList.addEventListener("click", () => setViewMode("list"));

  // Menu hambúrguer
  const hamburgerBtn = document.getElementById("hamburgerBtn");
  if (hamburgerBtn) {
    hamburgerBtn.addEventListener("click", toggleMobileMenu);
  }

  // Navegação
  setupNavigationListeners();

  // Botões de ação
  const resetFilters = document.getElementById("resetFilters");
  const retryLoad = document.getElementById("retryLoad");
  const useOfflineMode = document.getElementById("useOfflineMode");
  const showAllFromFavorites = document.getElementById("showAllFromFavorites");

  if (resetFilters) resetFilters.addEventListener("click", showAllPokemon);
  if (retryLoad) retryLoad.addEventListener("click", retryLoadPokemon);
  if (useOfflineMode) useOfflineMode.addEventListener("click", useOfflineCache);
  if (showAllFromFavorites)
    showAllFromFavorites.addEventListener("click", showAllPokemon);

  // Eventos personalizados
  window.addEventListener("pokemonSelected", handlePokemonSelected);
  window.addEventListener("searchCleared", handleSearchCleared);
  window.addEventListener("favoritesUpdated", handleFavoritesUpdated);
  window.addEventListener("showFavorites", handleShowFavorites);
  window.addEventListener("showNoFavorites", handleShowNoFavorites);
}

/**
 * Configura listeners de navegação
 */
function setupNavigationListeners() {
  document.querySelectorAll(".nav-link[data-filter]").forEach((link) => {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      const filter = this.dataset.filter;
      handleNavigation(filter);
    });
  });
}

/**
 * Manipula navegação
 */
function handleNavigation(filter) {
  updateNavigation(filter);
  closeMobileMenu();

  switch (filter) {
    case "all":
      showAllPokemon();
      break;
    case "favorites":
      PokemonFavorites.showFavoritesView();
      break;
    case "about":
      showAbout();
      break;
    default:
      if (isValidType(filter)) {
        filterByType(filter);
      }
      break;
  }
}

/**
 * Verifica se é tipo válido
 */
function isValidType(type) {
  const validTypes = [
    "normal",
    "fire",
    "water",
    "grass",
    "electric",
    "ice",
    "fighting",
    "poison",
    "ground",
    "flying",
    "psychic",
    "bug",
    "rock",
    "ghost",
    "dragon",
    "dark",
    "steel",
    "fairy",
  ];
  return validTypes.includes(type);
}

/**
 * Atualiza navegação
 */
function updateNavigation(activeFilter) {
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.remove("active");
  });

  const activeLink = document.querySelector(`[data-filter="${activeFilter}"]`);
  if (activeLink) {
    activeLink.classList.add("active");
  }

  AppState.currentFilter = activeFilter;
}

/**
 * Alterna menu mobile
 */
function toggleMobileMenu() {
  const hamburgerBtn = document.getElementById("hamburgerBtn");
  const navMenu = document.getElementById("navMenu");

  if (!hamburgerBtn || !navMenu) return;

  const isExpanded = hamburgerBtn.getAttribute("aria-expanded") === "true";
  hamburgerBtn.setAttribute("aria-expanded", !isExpanded);
  navMenu.setAttribute("aria-hidden", isExpanded);
}

/**
 * Fecha menu mobile
 */
function closeMobileMenu() {
  const hamburgerBtn = document.getElementById("hamburgerBtn");
  const navMenu = document.getElementById("navMenu");

  if (!hamburgerBtn || !navMenu) return;

  hamburgerBtn.setAttribute("aria-expanded", "false");
  navMenu.setAttribute("aria-hidden", "true");
}

/**
 * Cria skeleton loaders
 */
function createSkeletonLoaders() {
  const container = document.getElementById("skeletonContainer");
  if (!container) return;

  const skeletonCount = 12;
  let html = "";

  for (let i = 0; i < skeletonCount; i++) {
    html += `
            <div class="skeleton-card">
                <div class="skeleton-image"></div>
                <div class="skeleton-text short"></div>
                <div class="skeleton-text medium"></div>
                <div class="skeleton-text" style="width: 40%;"></div>
            </div>
        `;
  }

  container.innerHTML = html;
}

/**
 * Remove skeletons
 */
function removeSkeletons() {
  const container = document.getElementById("skeletonContainer");
  if (container) {
    container.innerHTML = "";
  }
}

/**
 * Carrega Pokémon
 */
async function loadPokemon() {
  updateStatus("Carregando...");

  try {
    // Tenta usar cache primeiro
    if (PokemonCache.isCacheValid()) {
      console.log("📦 Usando cache...");
      AppState.allPokemon = PokemonCache.getAllPokemonFromCache();
      AppState.filteredPokemon = [...AppState.allPokemon];

      renderPokemonCards();
      updatePokemonCount();
      updateStatus(`${AppState.allPokemon.length} Pokémon do cache`);
      removeSkeletons();
      return;
    }

    // Se não tiver cache válido, carrega da API
    console.log("🌐 Carregando da API...");
    AppState.allPokemon = await PokemonAPI.loadAllPokemon();
    AppState.filteredPokemon = [...AppState.allPokemon];

    renderPokemonCards();
    updatePokemonCount();
    updateStatus(`${AppState.allPokemon.length} Pokémon carregados`);
    removeSkeletons();

    // Esconde progresso
    const loadingProgress = document.getElementById("loadingProgress");
    if (loadingProgress) {
      loadingProgress.style.display = "none";
    }
  } catch (error) {
    console.error("❌ Erro ao carregar Pokémon:", error);

    // Tenta usar o que tem no cache
    const cached = PokemonCache.getAllPokemonFromCache();
    if (cached.length > 0) {
      AppState.allPokemon = cached;
      AppState.filteredPokemon = [...cached];
      renderPokemonCards();
      updateStatus(`${cached.length} Pokémon do cache (parcial)`);
      showNotification("Usando cache parcial", "warning");
    } else {
      showError("Não foi possível carregar os Pokémon");
    }

    removeSkeletons();
  }
}

/**
 * Renderiza cards Pokémon
 */
function renderPokemonCards() {
  const container = document.getElementById("pokemonContainer");
  if (!container) return;

  if (AppState.filteredPokemon.length === 0) {
    showNoResults();
    return;
  }

  hideMessages();

  const cardsHTML = AppState.filteredPokemon
    .map((pokemon) => {
      const isFavorite = PokemonFavorites.isFavorite(pokemon.id);

      return `
            <div class="pokemon-card ${isFavorite ? "favorite" : ""}" 
                 data-id="${pokemon.id}"
                 role="button"
                 tabindex="0"
                 aria-label="Ver detalhes de ${pokemon.name}">
                
                <div class="pokemon-card-header">
                    <span class="pokemon-number">${pokemon.number}</span>
                    <button class="favorite-btn ${
                      isFavorite ? "favorited" : ""
                    }" 
                            data-id="${pokemon.id}"
                            aria-label="${
                              isFavorite ? "Remover" : "Adicionar"
                            } aos favoritos">
                        <i class="${isFavorite ? "fas" : "far"} fa-star"></i>
                    </button>
                </div>
                
                <div class="pokemon-image-container">
                    <img src="${pokemon.image}" 
                         alt="${pokemon.name}" 
                         class="pokemon-image"
                         loading="lazy"
                         onerror="this.onerror=null; this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTgwIiBoZWlnaHQ9IjE4MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTgwIiBoZWlnaHQ9IjE4MCIgZmlsbD0iI2VlZWVlZSIvPjx0ZXh0IHg9IjkwIiB5PSI5MCIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpplZPSk5VPT0iMTIiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGRvbWluYW50LWJhc2VsaW5lPSJtaWRkbGUiIGZpbGw9IiM5OTk5OTkiPiMke3Bva2Vtb24uaWR9PC90ZXh0Pjwvc3ZnPg=='">
                </div>
                
                <h3 class="pokemon-name">${escapeHTML(pokemon.name)}</h3>
                
                <div class="pokemon-types">
                    ${pokemon.types
                      .map(
                        (type) => `
                        <span class="type-badge type-${
                          type.name
                        }" style="background: ${type.color || "#777"}">
                            <i class="${type.icon}"></i>
                            <span class="type-name">${type.name.toUpperCase()}</span>
                        </span>
                    `
                      )
                      .join("")}
                </div>
                
                <div class="cheat-section">
                    <span class="cheat-label">Cheat GameShark:</span>
                    <div class="cheat-code">
                        <span class="cheat-value">${pokemon.cheatCode}</span>
                        <button class="copy-cheat-btn" data-cheat="${
                          pokemon.cheatCode
                        }">
                            <i class="fas fa-copy"></i> Copiar
                        </button>
                    </div>
                </div>
            </div>
        `;
    })
    .join("");

  container.innerHTML = cardsHTML;

  // Adiciona eventos
  addCardEventListeners();
}

/**
 * Adiciona eventos aos cards
 */
function addCardEventListeners() {
  const container = document.getElementById("pokemonContainer");
  if (!container) return;

  // Click no card
  container.querySelectorAll(".pokemon-card").forEach((card) => {
    card.addEventListener("click", function (e) {
      if (
        !e.target.closest(".favorite-btn") &&
        !e.target.closest(".copy-cheat-btn")
      ) {
        const pokemonId = parseInt(this.dataset.id);
        const pokemon = AppState.allPokemon.find((p) => p.id === pokemonId);
        if (pokemon) {
          PokemonModal.openModal(pokemon);
        }
      }
    });

    // Enter key
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        const pokemonId = parseInt(this.dataset.id);
        const pokemon = AppState.allPokemon.find((p) => p.id === pokemonId);
        if (pokemon) {
          PokemonModal.openModal(pokemon);
        }
      }
    });
  });

  // Botões de favorito
  container.querySelectorAll(".favorite-btn").forEach((button) => {
    button.addEventListener("click", function (e) {
      e.stopPropagation();
      const pokemonId = parseInt(this.dataset.id);
      const pokemon = AppState.allPokemon.find((p) => p.id === pokemonId);
      PokemonFavorites.toggleFavorite(pokemonId, pokemon);
    });
  });

  // Botões de copiar cheat
  container.querySelectorAll(".copy-cheat-btn").forEach((button) => {
    button.addEventListener("click", function (e) {
      e.stopPropagation();
      const cheatCode = this.dataset.cheat;
      copyToClipboard(cheatCode, this);
    });
  });
}

/**
 * Mostra todos os Pokémon
 */
function showAllPokemon() {
  AppState.filteredPokemon = [...AppState.allPokemon];
  AppState.isShowingFavorites = false;
  AppState.currentFilter = "all";

  updateNavigation("all");
  renderPokemonCards();
  updatePokemonCount();
  updateStatus("Todos os Pokémon");
  hideMessages();
}

/**
 * Filtra por tipo
 */
function filterByType(type) {
  const filtered = AppState.allPokemon.filter((pokemon) =>
    pokemon.types.some((t) => t.name === type)
  );

  AppState.filteredPokemon = filtered;
  AppState.isShowingFavorites = false;
  AppState.currentFilter = type;

  renderPokemonCards();
  updatePokemonCount();
  updateStatus(`Tipo ${type.charAt(0).toUpperCase() + type.slice(1)}`);

  if (filtered.length === 0) {
    showNoResults();
  }
}

/**
 * Mostra sobre
 */
function showAbout() {
  const container = document.getElementById("pokemonContainer");
  if (!container) return;

  container.innerHTML = `
        <div class="about-content" style="grid-column: 1 / -1; padding: 2rem; background: var(--surface-color); border-radius: var(--border-radius-xl);">
            <h2>Sobre a Pokédex FireRed</h2>
            <p>Esta aplicação exibe informações completas dos 386 Pokémon da geração FireRed/LeafGreen.</p>
            
            <div class="about-features">
                <h3><i class="fas fa-star"></i> Funcionalidades:</h3>
                <ul>
                    <li>Busca por nome, número ou tipo</li>
                    <li>Sistema de favoritos com localStorage</li>
                    <li>Códigos de cheat GameShark</li>
                    <li>Informações detalhadas com evoluções</li>
                    <li>Design responsivo e acessível</li>
                    <li>Modo claro e escuro</li>
                    <li>Funciona offline com cache</li>
                </ul>
            </div>
            
            <div class="about-tech">
                <h3><i class="fas fa-code"></i> Tecnologias:</h3>
                <ul>
                    <li>HTML5, CSS3, JavaScript Vanilla</li>
                    <li>PokeAPI para dados dos Pokémon</li>
                    <li>Font Awesome para ícones</li>
                    <li>Google Fonts para tipografia</li>
                </ul>
            </div>
            
            <div class="about-note">
                <p><i class="fas fa-info-circle"></i> Dados obtidos da <a href="https://pokeapi.co" target="_blank" rel="noopener">PokeAPI</a>. Este projeto é apenas para fins educacionais.</p>
            </div>
        </div>
    `;

  updateNavigation("about");
  updateStatus("Sobre o projeto");
}

/**
 * Verifica conexão
 */
async function checkConnection() {
  const isOnline = await PokemonAPI.checkOnlineStatus();
  AppState.offlineMode = !isOnline;

  if (isOnline) {
    updateStatus("Conectado");
  } else {
    updateStatus("Modo offline");
    showNotification("Usando modo offline", "warning");
  }
}

/**
 * Tenta carregar novamente
 */
async function retryLoadPokemon() {
  hideMessages();
  createSkeletonLoaders();
  updateStatus("Tentando novamente...");
  await loadPokemon();
}

/**
 * Usa cache offline
 */
function useOfflineCache() {
  AppState.offlineMode = true;
  updateStatus("Usando cache offline");
  hideMessages();
  loadPokemon();
}

/**
 * Manipula Pokémon selecionado
 */
function handlePokemonSelected(e) {
  const { id } = e.detail;
  const pokemon = AppState.allPokemon.find((p) => p.id === id);
  if (pokemon) {
    PokemonModal.openModal(pokemon);
  }
}

/**
 * Manipula busca limpa
 */
function handleSearchCleared() {
  if (AppState.currentFilter === "favorites") {
    PokemonFavorites.showFavoritesView();
  } else {
    showAllPokemon();
  }
}

/**
 * Manipula favoritos atualizados
 */
function handleFavoritesUpdated() {
  PokemonFavorites.updateFavoriteButtons();

  if (AppState.currentFilter === "favorites") {
    PokemonFavorites.showFavoritesView();
  }
}

/**
 * Manipula show favorites
 */
function handleShowFavorites(e) {
  const favorites = e.detail.favorites;
  AppState.filteredPokemon = favorites;
  AppState.isShowingFavorites = true;
  AppState.currentFilter = "favorites";

  renderPokemonCards();
  updatePokemonCount();
  updateStatus(`${favorites.length} Pokémon favoritados`);

  document.getElementById("noResults").style.display = "none";
  document.getElementById("noFavorites").style.display =
    favorites.length === 0 ? "block" : "none";
}

/**
 * Manipula no favorites
 */
function handleShowNoFavorites() {
  document.getElementById("pokemonContainer").innerHTML = "";
  document.getElementById("noResults").style.display = "none";
  document.getElementById("noFavorites").style.display = "block";
  updatePokemonCount();
  updateStatus("Nenhum favorito");

  AppState.isShowingFavorites = true;
  AppState.currentFilter = "favorites";
}

/**
 * Atualiza contador
 */
function updatePokemonCount() {
  const countElement = document.getElementById("pokemonCount");
  if (countElement) {
    countElement.textContent = `${AppState.filteredPokemon.length} Pokémon`;
  }
}

/**
 * Atualiza status
 */
function updateStatus(message) {
  const statusElement = document.getElementById("statusMessage");
  if (statusElement) {
    statusElement.textContent = message;
  }
}

/**
 * Define modo de visualização
 */
function setViewMode(mode) {
  if (mode === AppState.currentView) return;

  AppState.currentView = mode;
  const container = document.getElementById("pokemonContainer");

  if (container) {
    container.classList.toggle("list-view", mode === "list");
  }

  const viewGrid = document.getElementById("viewGrid");
  const viewList = document.getElementById("viewList");

  if (viewGrid) viewGrid.classList.toggle("active", mode === "grid");
  if (viewList) viewList.classList.toggle("active", mode === "list");
}

/**
 * Alterna tema
 */
function toggleTheme() {
  const newTheme = AppState.theme === "light" ? "dark" : "light";
  setTheme(newTheme);
}

/**
 * Define tema
 */
function setTheme(theme) {
  AppState.theme = theme;
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("theme", theme);
}

/**
 * Mostra "nenhum resultado"
 */
function showNoResults() {
  document.getElementById("noResults").style.display = "block";
  document.getElementById("noFavorites").style.display = "none";
  document.getElementById("errorMessage").style.display = "none";
}

/**
 * Mostra erro
 */
function showError(message) {
  const errorElement = document.getElementById("errorMessage");
  if (errorElement) {
    const errorText = errorElement.querySelector("#errorText");
    if (errorText) {
      errorText.textContent = message;
    }
    errorElement.style.display = "block";
  }

  removeSkeletons();
}

/**
 * Esconde mensagens
 */
function hideMessages() {
  const noResults = document.getElementById("noResults");
  const noFavorites = document.getElementById("noFavorites");
  const errorMessage = document.getElementById("errorMessage");

  if (noResults) noResults.style.display = "none";
  if (noFavorites) noFavorites.style.display = "none";
  if (errorMessage) errorMessage.style.display = "none";
}

// =========================================
// INICIALIZAÇÃO
// =========================================

// Inicializa quando o DOM estiver pronto
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}
