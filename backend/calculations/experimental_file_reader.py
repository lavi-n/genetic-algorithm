import numpy as np

def read_experimental_data(filename):
    data = np.loadtxt(filename, delimiter="\t")

    if data.ndim == 1:
        data = data.reshape(1, -1)

    result = data.tolist()

    if data.shape[1] == 3:
        result = [row + [None] for row in result]
    elif data.shape[1] > 4:
        result = [row[:4] for row in result]

    return result

result = read_experimental_data("file.dat")
print(result)
