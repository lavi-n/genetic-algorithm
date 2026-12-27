import math
from calculations import neutron, xray
from constants.geneticConstants import BITS_PER_PARAMETER, FIT_PARAMETERS

def decode_gene(bits, low, high):
    '''
    Converts one gene (a list of bits) into a value between low and high
    '''
    number = int("".join(str(bit) for bit in bits),2)
    largest = 2 ** len(bits) - 1
    value = low + (number / largest ) * (high - low)
    return value

def decode_chromosome(chromosome, bounds, bits_per_value):
    '''
    Splits a chromosome into genes and decodes each one using its (low, high) bounds
    '''
    values = []
    for i,(low,high) in enumerate(bounds):
        start = i*bits_per_value
        gene = chromosome[start:start+bits_per_value]
        values.append(decode_gene(gene,low,high))
    return values

def apply_values(layers, values, names):
    '''
    Returns a copy of the layers with the decoded values filled in, leaving air unchanged
    '''
    new_layers = [dict(layers[0])]  
    position = 0                  
    for layer in layers[1:]:
        new_layer = dict(layer)
        for name in names:
            new_layer[name] = values[position]
            position += 1
        new_layers.append(new_layer)
    return new_layers

def calculate_fitness(measured, simulated):
    '''
    Scores how closely the simulated curve matches the measured one,
    using the mean squared difference of their logarithms (1 is a perfect match)
    '''
    total = 0
    for m, s in zip(measured, simulated):
        #difference = max(m, 1e-12) - max(s, 1e-12)
        difference = math.log10(max(m, 1e-12)) - math.log10(max(s, 1e-12))
        total += difference ** 2
    error = total / len(measured)
    return 1 / (1 + error)   

def simulate(layers, data, fit):
    '''
    Calculates the X-ray or neutron reflectivity of the layers at each q in the data,
    including the resolution when the data has a del q column
    '''
    if fit.fit_type == "neutron":
        if fit.spin is None:
            raise ValueError("A neutron fit needs spin 1 or 2.")
        layers = [{**layer, "magnetic_moment": layer.get("magneticMoment")}
                  for layer in layers]

    q = [row[0] for row in data]
    ratio = [row[3] / row[0] if row[3] is not None else 0 for row in data]
    if fit.fit_type == "xray":
        model, args = xray, (layers, fit.wavelength_angstrom)
    else:
        model, args = neutron, (layers, fit.wavelength_angstrom, fit.spin)
    if any(ratio):
        return model.smeared_reflectivity_array(*args, q, ratio).tolist()
    return model.reflectivity_array(*args, q).tolist()


def evaluate_population(population, bounds, fit):
    '''
    Returns one fitness score per chromosome, in the same order as the population
    '''
    names = FIT_PARAMETERS[fit.fit_type]
    data = [row for row in fit.data if row[1] > 0]  # log needs positive values
    measured = [row[1] for row in data]

    scores = []
    for chromosome in population:
        values = decode_chromosome(chromosome, bounds, BITS_PER_PARAMETER)
        layers = apply_values(fit.layers, values, names)
        simulated = simulate(layers, data, fit)
        scores.append(calculate_fitness(measured, simulated))
    return scores