USE Banco_Racao;
GO

IF COL_LENGTH('Produto', 'Codigo') IS NULL    ALTER TABLE Produto ADD Codigo VARCHAR(12) NULL;
IF COL_LENGTH('Produto', 'Tipo') IS NULL      ALTER TABLE Produto ADD Tipo VARCHAR(20) NULL;
IF COL_LENGTH('Produto', 'Unidade') IS NULL   ALTER TABLE Produto ADD Unidade VARCHAR(2) NULL;
IF COL_LENGTH('Produto', 'Descricao') IS NULL ALTER TABLE Produto ADD Descricao VARCHAR(200) NULL;
IF COL_LENGTH('Produto', 'Ativo') IS NULL     ALTER TABLE Produto ADD Ativo BIT NOT NULL CONSTRAINT DF_Produto_Ativo DEFAULT 1;
GO

UPDATE Produto SET
    Codigo    = 'R' + RIGHT('000' + CAST(Id_produto AS VARCHAR(10)), 3),
    Tipo      = 'Ração',
    Unidade   = 'un',
    Nome      = LEFT(Nome + ' ' + ISNULL(Peso, ''), 50),
    Descricao = Categoria
WHERE Codigo IS NULL;
GO

IF NOT EXISTS (SELECT 1 FROM Produto WHERE Codigo = 'RC001')
    INSERT INTO Produto (Nome, Peso, Categoria, Codigo, Tipo, Unidade, Descricao)
    VALUES ('Ração de Cachorro', NULL, 'Ração seca', 'RC001', 'Ração', 'kg', 'Ração seca para cães adultos (granel)');
IF NOT EXISTS (SELECT 1 FROM Produto WHERE Codigo = 'RG001')
    INSERT INTO Produto (Nome, Peso, Categoria, Codigo, Tipo, Unidade, Descricao)
    VALUES ('Ração de Gato', NULL, 'Ração seca', 'RG001', 'Ração', 'kg', 'Ração seca para gatos adultos (granel)');
IF NOT EXISTS (SELECT 1 FROM Produto WHERE Codigo = 'VC001')
    INSERT INTO Produto (Nome, Peso, Categoria, Codigo, Tipo, Unidade, Descricao)
    VALUES ('Vermífugo Cães', NULL, 'Medicamento', 'VC001', 'Medicamento', 'un', 'Vermífugo oral para cães');
IF NOT EXISTS (SELECT 1 FROM Produto WHERE Codigo = 'AP001')
    INSERT INTO Produto (Nome, Peso, Categoria, Codigo, Tipo, Unidade, Descricao)
    VALUES ('Antipulgas', NULL, 'Medicamento', 'AP001', 'Medicamento', 'un', 'Antipulgas e carrapatos');
IF NOT EXISTS (SELECT 1 FROM Produto WHERE Codigo = 'PC001')
    INSERT INTO Produto (Nome, Peso, Categoria, Codigo, Tipo, Unidade, Descricao)
    VALUES ('Petisco Cachorro', NULL, 'Petisco', 'PC001', 'Petisco', 'g', 'Petisco salgado para cães');
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_Produto_Codigo')
    CREATE UNIQUE INDEX UQ_Produto_Codigo ON Produto (Codigo) WHERE Codigo IS NOT NULL;
GO

IF COL_LENGTH('Lote_produto', 'Descartado_em') IS NULL ALTER TABLE Lote_produto ADD Descartado_em DATE NULL;
GO

IF NOT EXISTS (SELECT 1 FROM Lote_produto lp JOIN Produto p ON p.Id_produto = lp.Id_produto WHERE p.Codigo IN ('RC001', 'RG001', 'VC001', 'AP001', 'PC001'))
BEGIN
    DECLARE @hoje DATE = CAST(GETDATE() AS DATE);
    INSERT INTO Lote_produto (Lote, Quantidade, Validade, Id_produto)
    SELECT v.Lote, v.Quantidade, DATEADD(DAY, v.Dias, @hoje), p.Id_produto
    FROM (VALUES
        ('RC001', 'PD2409A', 45, 120),
        ('RC001', 'PD2501C', 30, 20),
        ('RC001', 'GN2312',  10, -10),
        ('RG001', 'WH2410B', 20, 60),
        ('RG001', 'WH2502',   8, 15),
        ('VC001', 'VRM-8812', 60, 150),
        ('AP001', 'AP-55102',  6, 10),
        ('PC001', 'SN-2207',  15000, 90)
    ) AS v (Codigo, Lote, Quantidade, Dias)
    JOIN Produto p ON p.Codigo = v.Codigo;
END
GO

ALTER TABLE Agendamento ALTER COLUMN Id_usuario INT NULL;
GO

IF COL_LENGTH('Agendamento', 'Status') IS NULL           ALTER TABLE Agendamento ADD Status VARCHAR(10) NOT NULL CONSTRAINT DF_Agendamento_Status DEFAULT 'pendente';
IF COL_LENGTH('Agendamento', 'Data_solicitacao') IS NULL ALTER TABLE Agendamento ADD Data_solicitacao DATE NULL CONSTRAINT DF_Agendamento_Solicitacao DEFAULT CAST(GETDATE() AS DATE);
IF COL_LENGTH('Agendamento', 'Observacao') IS NULL       ALTER TABLE Agendamento ADD Observacao VARCHAR(200) NULL;
IF COL_LENGTH('Agendamento', 'Sem_agendamento') IS NULL  ALTER TABLE Agendamento ADD Sem_agendamento BIT NOT NULL CONSTRAINT DF_Agendamento_SemAgend DEFAULT 0;
IF COL_LENGTH('Agendamento', 'Doador_nome') IS NULL      ALTER TABLE Agendamento ADD Doador_nome VARCHAR(100) NULL;
IF COL_LENGTH('Agendamento', 'Doador_documento') IS NULL ALTER TABLE Agendamento ADD Doador_documento VARCHAR(18) NULL;
IF COL_LENGTH('Agendamento', 'Doador_telefone') IS NULL  ALTER TABLE Agendamento ADD Doador_telefone VARCHAR(15) NULL;
GO


IF OBJECT_ID('Agendamento_item') IS NULL
CREATE TABLE Agendamento_item (
    Id_agendamento INT NOT NULL,
    Id_produto INT NOT NULL,
    Quantidade INT NOT NULL,

    CONSTRAINT PK_Agendamento_item PRIMARY KEY (Id_agendamento, Id_produto),
    CONSTRAINT FK_Item_Agendamento FOREIGN KEY (Id_agendamento) REFERENCES Agendamento(Id_agendamento),
    CONSTRAINT FK_Item_Produto FOREIGN KEY (Id_produto) REFERENCES Produto(Id_produto)
);
GO

ALTER TABLE Movimentacao ALTER COLUMN Id_agendamento INT NULL;
GO

IF COL_LENGTH('Movimentacao', 'Data') IS NULL        ALTER TABLE Movimentacao ADD Data DATETIME NOT NULL CONSTRAINT DF_Movimentacao_Data DEFAULT GETDATE();
IF COL_LENGTH('Movimentacao', 'Responsavel') IS NULL ALTER TABLE Movimentacao ADD Responsavel VARCHAR(50) NULL;
GO

UPDATE a SET Status = CASE WHEN a.Tipo = 'Doacao' THEN 'recebido' ELSE 'entregue' END
FROM Agendamento a
WHERE a.Status = 'pendente'
  AND EXISTS (SELECT 1 FROM Movimentacao m WHERE m.Id_agendamento = a.Id_agendamento);

UPDATE m SET Data = a.Data_agendada, Responsavel = ISNULL(m.Responsavel, 'Administrador')
FROM Movimentacao m
JOIN Agendamento a ON a.Id_agendamento = m.Id_agendamento
WHERE a.Data_agendada IS NOT NULL AND m.Responsavel IS NULL;

UPDATE Agendamento SET Data_solicitacao = ISNULL(DATEADD(DAY, -7, Data_agendada), CAST(GETDATE() AS DATE))
WHERE Data_solicitacao IS NULL;

INSERT INTO Agendamento_item (Id_agendamento, Id_produto, Quantidade)
SELECT m.Id_agendamento, lp.Id_produto, SUM(lm.Quantidade)
FROM Movimentacao m
JOIN Lote_movimentacao lm ON lm.Id_movimentacao = m.Id_movimentacao
JOIN Lote_produto lp ON lp.Id_lote_produto = lm.Id_lote_produto
WHERE m.Id_agendamento IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM Agendamento_item i WHERE i.Id_agendamento = m.Id_agendamento)
GROUP BY m.Id_agendamento, lp.Id_produto;
GO

IF NOT EXISTS (SELECT 1 FROM Agendamento_item i JOIN Produto p ON p.Id_produto = i.Id_produto WHERE p.Codigo = 'RC001')
BEGIN
    DECLARE @hoje DATE = CAST(GETDATE() AS DATE);
    DECLARE @rc INT = (SELECT Id_produto FROM Produto WHERE Codigo = 'RC001');
    DECLARE @rg INT = (SELECT Id_produto FROM Produto WHERE Codigo = 'RG001');
    DECLARE @vc INT = (SELECT Id_produto FROM Produto WHERE Codigo = 'VC001');
    DECLARE @id INT;

    INSERT INTO Agendamento (Data_agendada, Tipo, Id_usuario, Status, Data_solicitacao)
    VALUES (DATEADD(DAY, 3, @hoje), 'Retirada', 3, 'pendente', DATEADD(DAY, -1, @hoje));
    SET @id = SCOPE_IDENTITY();
    INSERT INTO Agendamento_item VALUES (@id, @rc, 10), (@id, @rg, 3);

    INSERT INTO Agendamento (Data_agendada, Tipo, Id_usuario, Status, Data_solicitacao)
    VALUES (DATEADD(DAY, 5, @hoje), 'Retirada', 5, 'pendente', @hoje);
    SET @id = SCOPE_IDENTITY();
    INSERT INTO Agendamento_item VALUES (@id, @rc, 6);

    INSERT INTO Agendamento (Data_agendada, Tipo, Id_usuario, Status, Data_solicitacao)
    VALUES (DATEADD(DAY, 1, @hoje), 'Retirada', 1, 'aprovado', DATEADD(DAY, -3, @hoje));
    SET @id = SCOPE_IDENTITY();
    INSERT INTO Agendamento_item VALUES (@id, @rc, 3);

    INSERT INTO Agendamento (Data_agendada, Tipo, Id_usuario, Status, Data_solicitacao)
    VALUES (DATEADD(DAY, 4, @hoje), 'Doacao', 6, 'pendente', @hoje);
    SET @id = SCOPE_IDENTITY();
    INSERT INTO Agendamento_item VALUES (@id, @rc, 50);

    INSERT INTO Agendamento (Data_agendada, Tipo, Id_usuario, Status, Data_solicitacao)
    VALUES (DATEADD(DAY, 1, @hoje), 'Doacao', 8, 'aprovado', DATEADD(DAY, -2, @hoje));
    SET @id = SCOPE_IDENTITY();
    INSERT INTO Agendamento_item VALUES (@id, @vc, 20);
END
GO

IF EXISTS (SELECT 1 FROM Produto WHERE Codigo = 'PC001' AND Unidade = 'kg')
BEGIN
    BEGIN TRANSACTION;
    DECLARE @pc INT = (SELECT Id_produto FROM Produto WHERE Codigo = 'PC001');
    UPDATE Lote_produto SET Quantidade = Quantidade * 1000 WHERE Id_produto = @pc AND Quantidade IS NOT NULL;
    UPDATE Agendamento_item SET Quantidade = Quantidade * 1000 WHERE Id_produto = @pc;
    UPDATE lm SET Quantidade = lm.Quantidade * 1000
    FROM Lote_movimentacao lm JOIN Lote_produto lp ON lp.Id_lote_produto = lm.Id_lote_produto
    WHERE lp.Id_produto = @pc AND lm.Quantidade IS NOT NULL;
    UPDATE Produto SET Unidade = 'g' WHERE Id_produto = @pc;
    COMMIT TRANSACTION;
END
GO

PRINT 'Alterações do Admin aplicadas.';
