"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildProvider = buildProvider;
const config_1 = require("../config");
const reservoir_1 = require("./reservoir");
const alchemy_1 = require("./alchemy");
function buildProvider() {
    const config = (0, config_1.getConfig)();
    if (config.nftProvider === 'alchemy') {
        return new alchemy_1.AlchemyProvider(config.alchemyApiKey);
    }
    return new reservoir_1.ReservoirProvider(config.reservoirApiKey, config.reservoirBaseUrl);
}
